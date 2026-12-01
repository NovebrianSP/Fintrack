<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { supabase } from '@/lib/supabase'

const auth = useAuthStore()
const userId = auth.session?.user.id
const savedName = auth.session?.user.user_metadata.display_name

const displayName = ref(typeof savedName === 'string' ? savedName : '')
const username = ref('')
const email = ref(auth.session?.user.email ?? '')
const phone = ref(auth.session?.user.phone ?? '')
const phoneOtp = ref('')
const phoneOtpRequested = ref(false)

const savingName = ref(false)
const savingUsername = ref(false)
const savingEmail = ref(false)
const requestingPhoneOtp = ref(false)
const verifyingPhoneOtp = ref(false)

const nameError = ref('')
const nameSuccess = ref('')
const usernameError = ref('')
const usernameSuccess = ref('')
const emailError = ref('')
const emailSuccess = ref('')
const phoneError = ref('')
const phoneSuccess = ref('')

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

async function loadUsername() {
  if (!supabase || !userId) {
    throw new Error('Sesi login tidak tersedia. Silakan masuk kembali.')
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('username')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  username.value = data?.username ?? ''
}

onMounted(() => {
  void loadUsername().catch((error: unknown) => {
    usernameError.value = getErrorMessage(error, 'Username gagal dimuat.')
  })
})

async function saveName() {
  nameError.value = ''
  nameSuccess.value = ''
  savingName.value = true

  try {
    await auth.updateProfile(displayName.value)
    displayName.value = displayName.value.trim()
    nameSuccess.value = 'Nama tampilan berhasil diperbarui.'
  } catch (error) {
    nameError.value = getErrorMessage(error, 'Nama tampilan gagal diperbarui.')
  } finally {
    savingName.value = false
  }
}

async function saveUsername() {
  usernameError.value = ''
  usernameSuccess.value = ''

  if (!supabase || !userId) {
    usernameError.value = 'Sesi login tidak tersedia. Silakan masuk kembali.'
    return
  }

  savingUsername.value = true

  try {
    const { error } = await supabase
      .from('profiles')
      .upsert(
        { id: userId, username: username.value.trim() },
        { onConflict: 'id' },
      )

    if (error?.code === '23505') {
      throw new Error('Username tersebut sudah digunakan.')
    }
    if (error) throw error

    username.value = username.value.trim()
    usernameSuccess.value = 'Username berhasil diperbarui.'
  } catch (error) {
    usernameError.value = getErrorMessage(error, 'Username gagal diperbarui.')
  } finally {
    savingUsername.value = false
  }
}

async function requestEmailChange() {
  emailError.value = ''
  emailSuccess.value = ''
  savingEmail.value = true

  try {
    await auth.updateEmail(email.value)
    emailSuccess.value =
      'Permintaan perubahan email dikirim. Periksa inbox untuk menyelesaikan konfirmasi.'
  } catch (error) {
    emailError.value = getErrorMessage(error, 'Permintaan perubahan email gagal.')
  } finally {
    savingEmail.value = false
  }
}

async function requestPhoneChange() {
  phoneError.value = ''
  phoneSuccess.value = ''

  const normalizedPhone = phone.value.trim()
  if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
    phoneError.value = 'Gunakan format internasional, misalnya +6281234567890.'
    return
  }

  requestingPhoneOtp.value = true

  try {
    await auth.requestPhoneChange(normalizedPhone)
    phone.value = normalizedPhone
    phoneOtp.value = ''
    phoneOtpRequested.value = true
    phoneSuccess.value = 'Kode verifikasi dikirim melalui SMS ke nomor baru.'
  } catch (error) {
    phoneError.value = getErrorMessage(error, 'Kode verifikasi gagal dikirim.')
  } finally {
    requestingPhoneOtp.value = false
  }
}

async function verifyPhoneChange() {
  phoneError.value = ''
  phoneSuccess.value = ''

  if (!phoneOtp.value.trim()) {
    phoneError.value = 'Masukkan kode verifikasi dari SMS.'
    return
  }

  verifyingPhoneOtp.value = true

  try {
    await auth.verifyPhoneChange(phone.value, phoneOtp.value)
    phoneOtpRequested.value = false
    phoneOtp.value = ''
    phoneSuccess.value = 'Nomor telepon berhasil diverifikasi dan diperbarui.'
  } catch (error) {
    phoneError.value = getErrorMessage(error, 'Verifikasi nomor telepon gagal.')
  } finally {
    verifyingPhoneOtp.value = false
  }
}
</script>

<template>
  <main class="profile-page">
    <section class="profile-card">
      <RouterLink :to="{ name: 'home' }">← Kembali ke dashboard</RouterLink>

      <h1>Edit profil</h1>
      <p>Perbarui informasi akun Fintrack kamu.</p>

      <form class="profile-form" @submit.prevent="saveName">
        <h2>Nama tampilan</h2>
        <label for="display-name">Nama</label>
        <input
          id="display-name"
          v-model="displayName"
          type="text"
          autocomplete="name"
          maxlength="80"
          required
        />
        <p v-if="nameError" class="message error" role="alert">{{ nameError }}</p>
        <p v-if="nameSuccess" class="message success" role="status">{{ nameSuccess }}</p>
        <button type="submit" :disabled="savingName">
          {{ savingName ? 'Menyimpan...' : 'Simpan nama' }}
        </button>
      </form>

      <form class="profile-form" @submit.prevent="saveUsername">
        <h2>Username</h2>
        <label for="username">Username</label>
        <input
          id="username"
          v-model="username"
          type="text"
          minlength="3"
          maxlength="30"
          pattern="[A-Za-z0-9_]{3,30}"
          autocomplete="username"
          required
        />
        <small>3–30 karakter: huruf, angka, atau garis bawah.</small>
        <p v-if="usernameError" class="message error" role="alert">{{ usernameError }}</p>
        <p v-if="usernameSuccess" class="message success" role="status">{{ usernameSuccess }}</p>
        <button type="submit" :disabled="savingUsername">
          {{ savingUsername ? 'Menyimpan...' : 'Simpan username' }}
        </button>
      </form>

      <form class="profile-form" @submit.prevent="requestEmailChange">
        <h2>Email</h2>
        <label for="email">Alamat email baru</label>
        <input
          id="email"
          v-model="email"
          type="email"
          autocomplete="email"
          required
        />
        <small>Email aktif mungkin baru berubah setelah konfirmasi melalui email.</small>
        <p v-if="emailError" class="message error" role="alert">{{ emailError }}</p>
        <p v-if="emailSuccess" class="message success" role="status">{{ emailSuccess }}</p>
        <button type="submit" :disabled="savingEmail">
          {{ savingEmail ? 'Mengirim...' : 'Kirim permintaan perubahan email' }}
        </button>
      </form>

      <form class="profile-form" @submit.prevent="requestPhoneChange">
        <h2>Nomor telepon</h2>
        <label for="phone">Nomor baru</label>
        <input
          id="phone"
          v-model="phone"
          type="tel"
          autocomplete="tel"
          placeholder="+6281234567890"
          required
        />
        <p v-if="phoneError" class="message error" role="alert">{{ phoneError }}</p>
        <p v-if="phoneSuccess" class="message success" role="status">{{ phoneSuccess }}</p>
        <button type="submit" :disabled="requestingPhoneOtp">
          {{ requestingPhoneOtp ? 'Mengirim kode...' : 'Kirim kode verifikasi' }}
        </button>

        <template v-if="phoneOtpRequested">
          <label for="phone-otp">Kode dari SMS</label>
          <input
            id="phone-otp"
            v-model="phoneOtp"
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
          />
          <button type="button" :disabled="verifyingPhoneOtp" @click="verifyPhoneChange">
            {{ verifyingPhoneOtp ? 'Memverifikasi...' : 'Verifikasi nomor' }}
          </button>
        </template>
      </form>
    </section>
  </main>
</template>

<style scoped>
.profile-page {
  display: grid;
  min-height: 100vh;
  place-items: center;
  padding: 24px;
}

.profile-card {
  width: min(100%, 520px);
  padding: 28px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow);
}

.profile-card h1 {
  margin: 16px 0 4px;
}

.profile-form {
  display: grid;
  gap: 10px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
}

.profile-form h2 {
  margin: 0;
  font-size: 15px;
}

.profile-form label {
  font-size: 13px;
  font-weight: 600;
}

.profile-form input {
  min-height: 42px;
  padding: 0 12px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: var(--surface-muted);
  color: var(--text);
}

.profile-form small {
  color: var(--muted);
}

.profile-form button {
  min-height: 42px;
  margin-top: 4px;
  border-radius: 7px;
  background: var(--green);
  color: white;
  cursor: pointer;
}

.profile-form button:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.message {
  margin: 0;
  font-size: 13px;
}

.message.error {
  color: var(--red);
}

.message.success {
  color: var(--green);
}
</style>
