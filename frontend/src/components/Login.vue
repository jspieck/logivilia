<template>
  <!-- A real form, so Enter in either field logs in (novalidate: the server
       answers empty or wrong input with a message below). -->
  <form novalidate @submit.prevent="login">
    <h2>{{ $t('login.title') }}</h2>
    <o-field :label="$t('common.email')">
      <o-input
        type="email"
        v-model="email"
        required>
      </o-input>
    </o-field>

    <o-field :label="$t('common.password')">
      <o-input
        type="password"
        v-model="password"
        required>
      </o-input>
    </o-field>

    <o-button
      type="submit"
      variant="primary"
      :disabled="isLoading">
      {{ $t('login.submit') }}
    </o-button>

    <div v-if="error" class="error-message">{{ error }}</div>
  </form>
</template>

<script>
import { ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useMainStore } from '@/store/store'
import AuthenticationService from '@/services/AuthenticationService'
import { apiErrorMessage } from '@/i18n'

export default {
  name: 'LoginComponent',
  setup() {
    const store = useMainStore()
    const router = useRouter()
    const route = useRoute()
    
    const email = ref('')
    const password = ref('')
    const error = ref(null)
    const isLoading = ref(false)

    const login = async () => {
      if (isLoading.value) return
      try {
        isLoading.value = true
        const response = await AuthenticationService.login({
          email: email.value,
          password: password.value
        })
        
        store.setToken(response.data.token)
        store.setUser(response.data.user)
        error.value = null
        
        // Back to the page that sent here (e.g. Folgen on a profile); only
        // paths of this site.
        const back = typeof route.query.redirect === 'string' ? route.query.redirect : ''
        router.push(back.startsWith('/') && !back.startsWith('//') ? back : '/')
      } catch (err) {
        error.value = apiErrorMessage(err)
      } finally {
        isLoading.value = false
      }
    }

    return {
      email,
      password,
      error,
      isLoading,
      login
    }
  }
}
</script>

<style scoped>
.error-message {
  color: red;
  margin-top: 1rem;
}
</style>
