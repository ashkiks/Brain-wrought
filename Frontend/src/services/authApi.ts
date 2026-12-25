import type { LoginResponse, UserDto } from '../types'
import { authApi as apiAuthApi } from '../lib/api.js'

export const authApi = {
  login: (username: string, password: string): Promise<LoginResponse> =>
    apiAuthApi.login(username, password) as Promise<LoginResponse>,
  register: (username: string, email: string, password: string): Promise<UserDto> =>
    apiAuthApi.register(username, email, password) as Promise<UserDto>,
}