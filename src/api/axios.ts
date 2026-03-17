import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

const BASE_URL = "http://localhost:3000";

export const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

let isRefreshing = false;

let failedQueue: Array<{
  resolve: (token?: string) => void;
  reject: (error: unknown) => void;
}> = [];

const processQueue = (error: unknown = null) => {
    failedQueue.forEach((promise) => {
        if(error) {
            promise.reject(error);
        }
        else {
            promise.resolve();
        }
    })

    failedQueue = [];
}

api.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {

        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean};

        if(error.response?.status === 401 && !originalRequest._retry) {

            if(originalRequest.url === '/refresh') {
                isRefreshing = false;
                processQueue(error)

                return Promise.reject(error);
            }

            if(isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({resolve, reject});
                }).then(() => api(originalRequest))
                .catch((err) => Promise.reject(err))
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                await api.post('/refresh');

                isRefreshing = false;
                processQueue();

                return api(originalRequest);
            }
            catch(err) {
                isRefreshing = false;
                processQueue(err)
                return Promise.reject(err)
            }
        }
        return Promise.reject(error)
    }
)