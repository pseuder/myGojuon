<template>
  <div class="mx-auto flex w-full max-w-[432px] flex-col gap-4 px-4 py-8">
    <!-- 點擊驗證信連結進來：驗證中 -->
    <div
      v-if="verifying"
      v-loading="true"
      :element-loading-text="t('profile.verifying')"
      class="h-40"
    ></div>

    <!-- 點擊重設密碼連結進來：設定新密碼 -->
    <template v-else-if="resetToken">
      <h1 class="text-center text-2xl font-bold text-indigo-700">
        {{ t("profile.reset_title") }}
      </h1>
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        :validate-on-rule-change="false"
        label-position="top"
        novalidate
        @submit.prevent="handleReset"
      >
        <el-form-item :label="t('profile.new_password')" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            name="new-password"
            show-password
            maxlength="128"
            autocomplete="new-password"
            :placeholder="t('profile.password_hint')"
            :validate-event="false"
            @input="clearError('password')"
          />
        </el-form-item>
        <el-form-item
          :label="t('profile.password_confirm')"
          prop="passwordConfirm"
        >
          <el-input
            v-model="form.passwordConfirm"
            type="password"
            name="password-confirm"
            show-password
            maxlength="128"
            autocomplete="new-password"
            :validate-event="false"
            @input="clearError('passwordConfirm')"
          />
        </el-form-item>
        <el-button
          type="primary"
          native-type="submit"
          class="mt-2 w-full"
          :loading="submitting"
        >
          {{ t("profile.submit_reset") }}
        </el-button>
      </el-form>
      <el-button link class="self-center" @click="leaveReset">
        {{ t("profile.back") }}
      </el-button>
    </template>

    <!-- 已登入：個人資料 -->
    <template v-else-if="authStore.isLoggedIn">
      <h1 class="text-center text-2xl font-bold text-indigo-700">
        {{ t("profile.title") }}
      </h1>
      <div class="flex flex-col items-center gap-1">
        <el-avatar :size="72" :icon="UserFilled" />
        <div class="max-w-full truncate text-xl font-semibold">
          {{ authStore.userName }}
        </div>
        <div class="max-w-full truncate text-gray-500">{{ user.email }}</div>
      </div>

      <el-descriptions :column="1" border>
        <el-descriptions-item :label="t('profile.provider')">
          {{
            user.provider === "email"
              ? t("profile.provider_email")
              : t("profile.provider_google")
          }}
          <el-tag
            v-if="user.email_verified"
            type="success"
            size="small"
            class="ml-2"
          >
            {{ t("profile.verified") }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item :label="t('profile.points')">
          {{ authStore.userPoint }}
        </el-descriptions-item>
        <el-descriptions-item :label="t('profile.joined')">
          {{ user.create_time || "-" }}
        </el-descriptions-item>
        <!-- <el-descriptions-item :label="t('profile.last_login')">
          {{ user.last_login || "-" }}
        </el-descriptions-item> -->
      </el-descriptions>

      <el-button type="danger" plain class="w-full" @click="handleLogout">
        {{ t("logout") }}
      </el-button>
    </template>

    <!-- 已註冊、等待點擊驗證信 -->
    <template v-else-if="pendingEmail">
      <el-result icon="success" :title="t('profile.pending_title')">
        <template #sub-title>
          <p class="break-words">
            {{ t("profile.pending_desc", { email: pendingEmail }) }}
          </p>
        </template>
        <template #extra>
          <div class="flex flex-col items-center gap-2">
            <el-button
              type="primary"
              :loading="submitting"
              :disabled="resendWait > 0"
              @click="handleResend"
            >
              {{
                resendWait > 0
                  ? t("profile.resend_in", { n: resendWait })
                  : t("profile.resend")
              }}
            </el-button>
            <el-button link style="margin-left: 0" @click="pendingEmail = ''">
              {{ t("profile.back") }}
            </el-button>
          </div>
        </template>
      </el-result>
    </template>

    <!-- 未登入：註冊 / 登入 -->
    <template v-else>
      <el-tabs v-model="mode" stretch>
        <el-tab-pane :label="t('profile.tab_login')" name="login" />
        <el-tab-pane :label="t('profile.tab_register')" name="register" />
        <el-tab-pane :label="t('profile.tab_forgot')" name="forgot" />
      </el-tabs>

      <!-- 忘記密碼：說明，寄出後顯示結果 -->
      <template v-if="mode === 'forgot'">
        <el-alert
          v-if="forgotSentTo"
          type="success"
          :closable="false"
          show-icon
          :title="t('profile.forgot_done', { email: forgotSentTo })"
        />
        <p v-else class="text-sm text-gray-500">
          {{ t("profile.forgot_desc") }}
        </p>
      </template>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        :validate-on-rule-change="false"
        label-position="top"
        novalidate
        @submit.prevent="handleSubmit"
      >
        <el-form-item :label="t('profile.email')" prop="email">
          <el-input
            v-model.trim="form.email"
            type="email"
            name="email"
            autocomplete="email"
            :validate-event="false"
            @input="clearError('email')"
          />
        </el-form-item>
        <!-- <el-form-item
          v-if="mode === 'register'"
          :label="t('profile.name')"
          prop="name"
        >
          <el-input
            v-model.trim="form.name"
            name="nickname"
            maxlength="50"
            autocomplete="nickname"
            :placeholder="t('profile.name_placeholder')"
          />
        </el-form-item> -->
        <el-form-item
          v-if="mode !== 'forgot'"
          :label="t('profile.password')"
          prop="password"
        >
          <el-input
            v-model="form.password"
            type="password"
            name="password"
            show-password
            maxlength="128"
            :autocomplete="
              mode === 'register' ? 'new-password' : 'current-password'
            "
            :placeholder="mode === 'register' ? t('profile.password_hint') : ''"
            :validate-event="false"
            @input="clearError('password')"
          />
        </el-form-item>
        <el-form-item
          v-if="mode === 'register'"
          :label="t('profile.password_confirm')"
          prop="passwordConfirm"
        >
          <el-input
            v-model="form.passwordConfirm"
            type="password"
            name="password-confirm"
            show-password
            maxlength="128"
            autocomplete="new-password"
            :validate-event="false"
            @input="clearError('passwordConfirm')"
          />
        </el-form-item>

        <!-- 「上次使用」標籤貼在按鈕右上角：上次是用 Email 密碼登入 -->
        <div class="relative mt-2">
          <el-button
            type="primary"
            native-type="submit"
            class="w-full"
            :loading="submitting"
            :disabled="mode === 'forgot' && forgotWait > 0"
          >
            {{ submitLabel }}
          </el-button>
          <el-tag
            v-if="mode === 'login' && authStore.lastLoginMethod === 'email'"
            type="warning"
            effect="dark"
            size="small"
            round
            class="last-used-tag"
          >
            {{ t("profile.last_used") }}
          </el-tag>
        </div>
      </el-form>

      <el-divider></el-divider>

      <!-- Google：沒有帳號會自動建立；上次是用 Google 登入時同樣標上標籤 -->
      <div ref="googleBox" class="flex w-full justify-center">
        <div class="relative">
          <GoogleLogin
            v-if="googleWidth"
            :key="googleWidth"
            :callback="handleGoogleLogin"
            :button-config="{
              theme: 'outline',
              size: 'large',
              width: googleWidth,
            }"
          />
          <el-tag
            v-if="authStore.lastLoginMethod === 'google'"
            type="warning"
            effect="dark"
            size="small"
            round
            class="last-used-tag"
          >
            {{ t("profile.last_used") }}
          </el-tag>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { UserFilled } from "@element-plus/icons-vue";

/*-- i18n --*/
import { useI18n } from "vue-i18n";
const { t, te, locale } = useI18n();

/*-- store --*/
import { useAuthStore, usePlaylistStore } from "@/stores/index.js";
const authStore = useAuthStore();
const playlistStore = usePlaylistStore();

const route = useRoute();
const router = useRouter();

const user = computed(() => authStore.user ?? {});

const mode = ref("login"); // login | register | forgot
const formRef = ref(null);
const submitting = ref(false);
const verifying = ref(false);
const pendingEmail = ref(""); // 有值代表已寄出驗證信，等待使用者點擊
const resetToken = ref(""); // 有值代表從重設密碼連結進來，顯示設定新密碼表單
const forgotSentTo = ref(""); // 最近一次寄出重設密碼信的 Email
const form = reactive({
  email: "",
  name: "",
  password: "",
  passwordConfirm: "",
});

const PASSWORD_MIN_LENGTH = 8;
const RESEND_COOLDOWN = 60; // 秒，與後端一致

// 只在按下送出時驗證：各輸入框都關掉 validate-event，規則不需要指定 trigger
const rules = computed(() => {
  const required = {
    required: true,
    message: t("profile.required"),
  };
  const base = {
    email: [
      required,
      {
        type: "email",
        message: t("profile.err.invalid_email"),
      },
    ],
    password: [required],
  };
  if (!resetToken.value) {
    if (mode.value === "forgot") return { email: base.email };
    if (mode.value === "login") return base;
  }
  // 註冊、設定新密碼：檢查密碼長度與確認密碼
  return {
    ...(resetToken.value ? {} : { email: base.email }),
    password: [
      required,
      {
        min: PASSWORD_MIN_LENGTH,
        message: t("profile.err.weak_password"),
      },
    ],
    passwordConfirm: [
      required,
      {
        validator: (_rule, value, callback) =>
          value === form.password
            ? callback()
            : callback(new Error(t("profile.password_mismatch"))),
      },
    ],
  };
});

// 切換登入 / 註冊時清掉上一個模式留下的驗證訊息
watch(mode, () => formRef.value?.clearValidate());
// 開始修改某個欄位時，收掉它上次送出留下的錯誤訊息
const clearError = (field) => formRef.value?.clearValidate(field);

// 後端回傳的錯誤代碼轉成目前語言的訊息
const showError = (error) => {
  const key = `profile.err.${error.code}`;
  if (error.code && te(key)) {
    ElMessage.error(t(key));
  } else if (error.message === "Network Error") {
    ElMessage.error(t("network_error"));
  } else {
    ElMessage.error(t("unexpect_error"));
  }
};

/*-- 重寄倒數（驗證信、重設密碼信各自計算） --*/
const useCountdown = () => {
  const remain = ref(0);
  let timer = null;
  const start = () => {
    clearInterval(timer);
    remain.value = RESEND_COOLDOWN;
    timer = setInterval(() => {
      remain.value -= 1;
      if (remain.value <= 0) clearInterval(timer);
    }, 1000);
  };
  onUnmounted(() => clearInterval(timer));
  return [remain, start];
};
const [resendWait, startResendCountdown] = useCountdown();
const [forgotWait, startForgotCountdown] = useCountdown();

const submitLabel = computed(() => {
  if (mode.value === "register") return t("profile.submit_register");
  if (mode.value === "login") return t("profile.submit_login");
  return forgotWait.value > 0
    ? t("profile.forgot_resend_in", { n: forgotWait.value })
    : t("profile.submit_forgot");
});

const afterLogin = async (message) => {
  form.password = "";
  form.passwordConfirm = "";
  pendingEmail.value = "";
  ElMessage.success(message);
  await playlistStore.fetchPlaylists();
};

/*-- Google 按鈕寬度跟隨表單 --*/
// Google 只接受像素值（上限 400），且按鈕只在掛載時繪製一次，寬度變動時靠 key 重繪
const googleBox = ref(null);
const googleWidth = ref(0);
const googleResizeObserver = new ResizeObserver(([entry]) => {
  const width = Math.min(400, Math.floor(entry.contentRect.width));
  if (width) googleWidth.value = width;
});
watch(googleBox, (el) => {
  googleResizeObserver.disconnect();
  if (el) googleResizeObserver.observe(el);
});
onUnmounted(() => googleResizeObserver.disconnect());

// Google 註冊 / 登入：後端查不到此使用者時自動建立
const handleGoogleLogin = async (response) => {
  try {
    await authStore.login(response.credential);
    await afterLogin(t("login_success"));
  } catch (error) {
    console.log(error);
    showError(error);
  }
};

const handleSubmit = async () => {
  if (submitting.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    if (mode.value === "forgot") {
      await authStore.forgotPassword(form.email, locale.value);
      forgotSentTo.value = form.email;
      startForgotCountdown();
    } else if (mode.value === "register") {
      await authStore.registerEmail(
        form.email,
        form.password,
        form.name,
        locale.value,
      );
      pendingEmail.value = form.email;
      form.password = "";
      form.passwordConfirm = "";
      mode.value = "login";
      startResendCountdown();
    } else {
      await authStore.loginEmail(form.email, form.password);
      await afterLogin(t("login_success"));
    }
  } catch (error) {
    showError(error);
    if (error.code === "resend_cooldown" && mode.value === "forgot") {
      startForgotCountdown();
    }
    // 帳號還沒驗證：切到等待驗證畫面，讓使用者可以重寄驗證信
    if (error.code === "email_not_verified") pendingEmail.value = form.email;
  } finally {
    submitting.value = false;
  }
};

const handleResend = async () => {
  if (submitting.value) return;
  submitting.value = true;
  try {
    await authStore.resendVerification(pendingEmail.value, locale.value);
    ElMessage.success(t("profile.resend_done"));
    startResendCountdown();
  } catch (error) {
    showError(error);
    if (error.code === "resend_cooldown") startResendCountdown();
  } finally {
    submitting.value = false;
  }
};

// 設定新密碼：成功後直接登入
const handleReset = async () => {
  if (submitting.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  submitting.value = true;
  try {
    await authStore.resetPassword(resetToken.value, form.password);
    resetToken.value = "";
    await afterLogin(t("profile.reset_success"));
  } catch (error) {
    showError(error);
    // 連結失效：切到忘記密碼分頁重新申請
    if (error.code === "invalid_reset_token") {
      leaveReset();
      mode.value = "forgot";
    }
  } finally {
    submitting.value = false;
  }
};

// 離開設定新密碼畫面，回到登入
const leaveReset = () => {
  resetToken.value = "";
  form.password = "";
  form.passwordConfirm = "";
  mode.value = "login";
};

const handleLogout = () => {
  authStore.logout();
  ElMessage.success(t("logout_success"));
};

onMounted(async () => {
  document.title = `${t("profile.title")} | ${t("meta.title")}`;

  // 驗證信連結：/Profile?verify=<token>，換到登入狀態後把 token 從網址移除
  const verifyToken = route.query.verify;
  // 重設密碼連結：/Profile?reset=<token>，先存起來並從網址移除，避免留在瀏覽紀錄
  const queryResetToken = route.query.reset;
  if (typeof queryResetToken === "string" && queryResetToken) {
    resetToken.value = queryResetToken;
    router.replace({ path: route.path });
  } else if (typeof verifyToken === "string" && verifyToken) {
    verifying.value = true;
    try {
      await authStore.verifyEmail(verifyToken);
      await afterLogin(t("profile.verify_success"));
    } catch (error) {
      // 連結已用過但這個瀏覽器已登入時，直接顯示個人資料即可
      if (!authStore.isLoggedIn) showError(error);
    } finally {
      verifying.value = false;
      router.replace({ path: route.path });
    }
  } else if (authStore.isLoggedIn) {
    // 更新點數、上次登入等最新資料
    authStore.fetchCurrentUser();
  }
});
</script>

<style scoped>
/* 「上次使用」標籤：貼在按鈕右上角，不佔版面也不影響按鈕置中 */
.last-used-tag {
  position: absolute;
  top: -10px;
  right: -12px;
  z-index: 1;
  pointer-events: none;
}
</style>
