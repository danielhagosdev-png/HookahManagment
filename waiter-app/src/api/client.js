import AsyncStorage from '@react-native-async-storage/async-storage';

export const SERVER_URL = 'http://192.168.1.100:4000';

const TOKEN_KEY = 'waiter_token';

export function saveToken(token) {
  return AsyncStorage.setItem(TOKEN_KEY, token);
}
export function loadToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}
export function clearToken() {
  return AsyncStorage.removeItem(TOKEN_KEY);
}

function request(method, path, body) {
  return AsyncStorage.getItem(TOKEN_KEY).then((token) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = 'Bearer ' + token;

    return fetch(SERVER_URL + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }).then((res) => {
    return res.text().then((text) => {
      let data;
      try { data = JSON.parse(text); } catch { data = { message: text }; }
      if (!res.ok) {
        const err = new Error(data && data.message ? data.message : 'HTTP ' + res.status);
        err.status = res.status;
        throw err;
      }
      return data;
    });
  });
}

export const api = {
  get:    (path)       => request('GET',    path),
  post:   (path, body) => request('POST',   path, body),
  patch:  (path, body) => request('PATCH',  path, body),
  put:    (path, body) => request('PUT',    path, body),
  delete: (path)       => request('DELETE', path),
};
