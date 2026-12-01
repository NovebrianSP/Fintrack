import { defineStore } from "pinia";
import { ref } from "vue";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export const useAuthStore = defineStore("auth", () => {
  const session = ref<Session | null>(null);
  const initialized = ref(false);

  async function initialize() {
    if (!isSupabaseConfigured || !supabase || initialized.value) {
      initialized.value = true;
      return;
    }

    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    session.value = data.session;
    supabase.auth.onAuthStateChange((_event, nextSession) => {
      session.value = nextSession;
    });
    initialized.value = true;
  }

  async function signIn(email: string, password: string) {
    if (!supabase) throw new Error("Koneksi Supabase belum dikonfigurasi.");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    session.value = data.session;
  }

  async function signUp(email: string, password: string) {
    if (!supabase) throw new Error("Koneksi Supabase belum dikonfigurasi.");
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    session.value = data.session;
    return data.user;
  }

  async function updateProfile(displayName: string) {
    if (!supabase) throw new Error("Koneksi Supabase belum dikonfigurasi.");

    const currentSession = session.value;
    if (!currentSession) throw new Error("Sesi login tidak tersedia. Silakan masuk kembali.");

    const normalizedName = displayName.trim();
    if (!normalizedName || normalizedName.length > 80) {
      throw new Error("Nama tampilan harus diisi dan maksimal 80 karakter.");
    }

    const { data, error } = await supabase.auth.updateUser({
      data: {
        ...currentSession.user.user_metadata,
        display_name: normalizedName,
      },
    });

    if (error) throw error;
    if (!data.user) throw new Error("Data profil tidak diterima dari Supabase.");

    session.value = { ...currentSession, user: data.user };
    return data.user;
  }

  async function updateEmail(email: string) {
    if (!supabase) throw new Error("Koneksi Supabase belum dikonfigurasi.");
    if (!session.value) throw new Error("Sesi login tidak tersedia.");

    const { data, error } = await supabase.auth.updateUser({
      email: email.trim(),
    });

    if (error) throw error;
    return data.user;
  }

  async function requestPhoneChange(phone: string) {
    if (!supabase) throw new Error("Koneksi Supabase belum dikonfigurasi.");
    if (!session.value) throw new Error("Sesi login tidak tersedia.");

    const { error } = await supabase.auth.updateUser({
      phone: phone.trim(),
    });

    if (error) throw error;
  }

  async function verifyPhoneChange(phone: string, token: string) {
    if (!supabase) throw new Error("Koneksi Supabase belum dikonfigurasi.");
    if (!session.value) throw new Error("Sesi login tidak tersedia.");

    const { data, error } = await supabase.auth.verifyOtp({
      phone: phone.trim(),
      token: token.trim(),
      type: "phone_change",
    });

    if (error) throw error;

    if (data.session) {
      session.value = data.session;
    }

    return data.user;
  }

  async function signOut(scope: "local" | "global" = "global") {
    if (supabase) {
      const { error } = await supabase.auth.signOut({ scope });
      if (scope === "local") session.value = null;
      if (error) throw error;
    }
    session.value = null;
  }

  return { session, initialized, initialize, signIn, signUp, updateProfile, updateEmail, requestPhoneChange, verifyPhoneChange, signOut };
});
