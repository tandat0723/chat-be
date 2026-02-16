import { useAuthStore } from '@/stores/useAuthStore'
import axios from 'axios'

const api = axios.create({
    baseURL: import.meta.env.MODE === 'development' ? 'http://localhost:5001/api' : '/api',
    withCredentials: true
})

// gan access token vao req
api.interceptors.request.use((config) => {
    const { accessToken } = useAuthStore.getState()

    if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`
    }

    return config
})

// tu dong gọi rf api khi access token het han
api.interceptors.response.use((res) => res, async (error) => {
    const originalRequest = error.config

    //cac api khong can check
    if (originalRequest.url.includes('/auth/signin') ||
        originalRequest.url.includes('/auth/signup') ||
        originalRequest.url.includes('/auth/refresh')
    ) {
        return Promise.reject(error)
    }

    originalRequest._retryCount = originalRequest._retryCount || 0

    if (error.response?.status === 403 && originalRequest._retryCount < 4) {
        originalRequest._retryCount += 1
        console.log('Refresh attempt', originalRequest._retryCount)

        try {
            const res = await api.post('/auth/refresh')
            console.log('Refresh response:', res.data);
            const newAccessToken = res.data.accessToken

            useAuthStore.getState().setAccessToken(newAccessToken)
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`

            return api(originalRequest)
        } catch (refreshError) {
            useAuthStore.getState().clearState()
            return Promise.reject(refreshError)
        }
    }

    return Promise.reject(error)
})

export default api