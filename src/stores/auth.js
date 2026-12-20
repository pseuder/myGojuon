// stores/auth.js
import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { decodeCredential } from "vue3-google-login";

/*-- API --*/
import { useApi } from "@/composables/useApi.js";

export const useAuthStore = defineStore(
  "auth",
  () => {
    // --- State ---
    const user = ref(null);
    const token = ref(null);
    const freePredictTimes = ref(null);
    // 上次登入用的方式（google / email）；登出後仍保留，供登入頁標示「上次使用」
    const lastLoginMethod = ref(null);

    // --- Getters ---
    const isLoggedIn = computed(() => !!token.value && !!user.value);
    const isActive = computed(() => user.value?.is_active ?? false);
    const isAdmin = computed(() => user.value?.is_admin ?? false);

    const userName = computed(() => user.value?.name ?? "unknown");
    const userPoint = computed(() => user.value?.point ?? 0);

    // --- Actions ---
    async function login(credential) {
      const myAPI = useApi();
      const userData = decodeCredential(credential);
      const { name, email, picture, sub } = userData;
      const res = await myAPI.post("/login", { email, name, picture, sub });
      const resData = res.data;

      token.value = resData.token;
      user.value = resData.userinfo;
      lastLoginMethod.value = "google";
    }

    // Email 註冊 / 登入用：後端以 message 回傳錯誤代碼，轉成帶 code 的 Error 給頁面翻譯
    async function authPost(path, body) {
      const res = await useApi().post(path, body);
      if (res.status !== "success") {
        const error = new Error(res.message);
        error.code = res.message;
        throw error;
      }
      return res.data;
    }

    function setSession(data) {
      token.value = data.token;
      user.value = data.userinfo;
      lastLoginMethod.value = "email";
    }

    // 註冊後需點擊驗證信連結才會登入
    const registerEmail = (email, password, name, lang) =>
      authPost("/register", { email, password, name, lang });

    const resendVerification = (email, lang) =>
      authPost("/resend_verification", { email, lang });

    async function loginEmail(email, password) {
      setSession(await authPost("/login_email", { email, password }));
    }

    async function verifyEmail(verifyToken) {
      setSession(await authPost("/verify_email", { token: verifyToken }));
    }

    // 忘記密碼：寄出重設密碼連結
    const forgotPassword = (email, lang) =>
      authPost("/forgot_password", { email, lang });

    // 點擊重設連結後設定新密碼，成功即登入
    async function resetPassword(resetToken, password) {
      setSession(
        await authPost("/reset_password", { token: resetToken, password }),
      );
    }

    async function fetchCurrentUser() {
      if (!token.value) return;
      try {
        const myAPI = useApi();
        const res = await myAPI.get("/auth_me");
        user.value = res.data;
        return res.data;
      } catch (error) {
        console.log(error);
      }
    }

    function logout() {
      // 加入此功能前就已登入的使用者沒有紀錄，登出時依帳號類型補上
      if (!lastLoginMethod.value && user.value) {
        lastLoginMethod.value = user.value.provider ?? "google";
      }
      user.value = null;
      token.value = null;
    }

    function updatePoint(point) {
      if (user.value) user.value.point = point;
    }

    async function fetchFreePredictTimes() {
      try {
        const myAPI = useApi();
        const res = await myAPI.get("/get_free_predict_times");
        freePredictTimes.value = res.data ?? 0;
      } catch {
        freePredictTimes.value = 0;
      }
    }

    function decrementFreePredictTimes() {
      if (freePredictTimes.value > 0) freePredictTimes.value--;
    }

    async function debugLogin(jwt) {
      token.value = jwt;
      await fetchCurrentUser();
    }

    return {
      user,
      token,
      freePredictTimes,
      lastLoginMethod,
      isLoggedIn,
      isActive,
      isAdmin,
      userName,
      userPoint,
      login,
      registerEmail,
      resendVerification,
      loginEmail,
      verifyEmail,
      forgotPassword,
      resetPassword,
      fetchCurrentUser,
      logout,
      updatePoint,
      fetchFreePredictTimes,
      decrementFreePredictTimes,
      debugLogin,
    };
  },
  {
    persist: true, // 全部 state 自動存到 localStorage
  },
);
