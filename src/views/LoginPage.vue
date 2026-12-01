<script setup lang="ts">
import CryptoJS from 'crypto-js';
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { errorText, json, postJson, setSession } from '../api/ndfx-client';

interface LoginResult {
  token: string;
  userInfo: { realname?: string; loginTenantId?: number | string };
}

const router = useRouter();
const username = ref('');
const password = ref('');
const captcha = ref('');
const captchaImage = ref('');
const checkKey = ref('');
const loadingCaptcha = ref(false);
const loggingIn = ref(false);
const error = ref('');
const captchaError = ref('');

async function refreshCaptcha() {
  loadingCaptcha.value = true;
  captcha.value = '';
  captchaImage.value = '';
  captchaError.value = '';
  checkKey.value = Date.now() + Math.random().toString(36).slice(2);
  try {
    const { result } = await json<string>(`/sys/randomImage/${checkKey.value}`, undefined, false);
    captchaImage.value = result;
  } catch (cause) {
    captchaError.value = errorText(cause);
  } finally {
    loadingCaptcha.value = false;
  }
}

function encryptPassword(value: string) {
  // The existing login endpoint expects this AES-CBC wire format.
  return CryptoJS.AES.encrypt(value, CryptoJS.enc.Utf8.parse('1234567890adbcde'), {
    iv: CryptoJS.enc.Utf8.parse('1234567890hjlkew'),
  }).toString();
}

async function login() {
  if (loggingIn.value || loadingCaptcha.value || !captchaImage.value) return;
  loggingIn.value = true;
  error.value = '';
  try {
    const { result } = await json<LoginResult>('/sys/login', postJson({
      username: username.value.trim(),
      password: encryptPassword(password.value),
      captcha: captcha.value.trim(),
      checkKey: checkKey.value,
    }), false);
    if (!result?.token) throw new Error('登录响应缺少会话信息。');
    setSession({
      token: result.token,
      name: result.userInfo.realname || username.value,
      tenantId: result.userInfo.loginTenantId ?? 0,
    });
    await router.replace({ name: 'results' });
  } catch (cause) {
    error.value = errorText(cause);
    await refreshCaptcha();
  } finally {
    loggingIn.value = false;
  }
}

onMounted(refreshCaptcha);
</script>

<template>
  <main class="login-page">
    <section class="panel login-panel" aria-labelledby="login-title">
      <div class="brand"><span class="brand-mark" aria-hidden="true"></span> NDFX</div>
      <h1 id="login-title">登录</h1>
      <form class="login-form" @submit.prevent="login">
        <label for="username">账号</label>
        <input id="username" v-model.trim="username" autocomplete="username" required />
        <label for="password">密码</label>
        <input id="password" v-model="password" type="password" autocomplete="current-password" required />
        <label for="captcha">验证码</label>
        <div class="captcha-row">
          <input id="captcha" v-model.trim="captcha" maxlength="4" autocomplete="off" required />
          <button type="button" class="captcha-button" :disabled="loadingCaptcha || loggingIn" aria-label="刷新验证码" @click="refreshCaptcha">
            <img v-if="captchaImage" :src="captchaImage" alt="四位图形验证码" />
            <span v-else>{{ loadingCaptcha ? '加载中' : '获取验证码' }}</span>
          </button>
        </div>
        <p v-if="captchaError" class="error" role="alert">{{ captchaError }}</p>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="primary login-submit" :disabled="loggingIn || loadingCaptcha || !captchaImage">
          {{ loggingIn ? '登录中…' : '登录' }}
        </button>
      </form>
    </section>
  </main>
</template>
