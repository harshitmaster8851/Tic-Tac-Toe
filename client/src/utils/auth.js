const API_URL = 'https://tic-tac-toe-mf6l.onrender.com';
const SESSION = 'harshit.tictactoe.v1.session';
const text = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');

// Keep this deployment's accounts separate on the existing shared game API.
// The game-specific credential is itself sensitive. Never log or persist it.
async function gameCredentials(name, password) {
    if (!/^[a-zA-Z0-9_-]{3,24}$/.test(name)) {
        throw new Error('Use 3–24 letters, numbers, underscores or hyphens for your username.');
    }
    if (password.length < 8 || password.length > 128) {
        throw new Error('Use a password of 8 to 128 characters.');
    }
    const salt = await crypto.subtle.digest('SHA-256',
        text.encode('harshitmaster8851/Tic-Tac-Toe:v1:' + name.toLowerCase()));
    const key = await crypto.subtle.importKey('raw', text.encode(password), 'PBKDF2', false, ['deriveBits']);
    const value = await crypto.subtle.deriveBits({
        name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256'
    }, key, 256);
    return { username: 'htt_' + hex(salt).slice(0, 24), password: hex(value) };
}

async function request(path, username, password) {
    const account = await gameCredentials(username.trim(), password);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 75000);
    let response, data;
    try {
        response = await fetch(API_URL + path, {
            method: 'POST', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(account), signal: controller.signal
        });
        data = await response.json();
    } catch {
        throw new Error('The game server is waking up or unavailable. Please try again in a minute.');
    } finally {
        clearTimeout(timer);
    }
    if (!response.ok) {
        if (response.status >= 500) throw new Error('The game server is unavailable. Please try again later.');
        if (response.status === 429) throw new Error('Please wait a minute before trying again.');
        if (path === '/register') throw new Error('That username is unavailable. Try a different one.');
        throw new Error('Incorrect username or password. New here? Create an account first.');
    }
    if (path === '/login' && (!data?.token || data.username !== account.username)) {
        throw new Error('Login could not be confirmed. Please try again.');
    }
}

export const register = (username, password) => request('/register', username, password);
export const login = async (username, password) => {
    await request('/login', username, password);
    // The game API has no authenticated data endpoints. Keep only the UI profile,
    // not the password or a reusable bearer token, for the one-hour game session.
    const user = { username: username.trim(), expires: Date.now() + 3600000 };
    try { sessionStorage.setItem(SESSION, JSON.stringify(user)); } catch { /* private browser */ }
    return user;
};
export const logout = () => {
    try { sessionStorage.removeItem(SESSION); } catch { /* private browser */ }
};
export const getCurrentUser = () => {
    try {
        const user = JSON.parse(sessionStorage.getItem(SESSION));
        if (user?.expires > Date.now() && typeof user.username === 'string') return user.username;
    } catch { /* no saved session */ }
    logout();
    return null;
};
