import React, { useState } from 'react';
import { login, register } from '../utils/auth';

const AuthModal = ({ isOpen, onClose, onLoginSuccess }) => {
    const [creating, setCreating] = useState(false);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    if (!isOpen) return null;

    const submit = async (event) => {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setMessage('');
        setError('');
        try {
            if (creating) {
                await register(username, password);
                setPassword('');
                setCreating(false);
                setMessage('Account created. Log in to play.');
            } else {
                const user = await login(username, password);
                onLoginSuccess(user.username);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const switchForm = () => {
        setCreating(!creating);
        setPassword('');
        setError('');
        setMessage('');
    };

    return (
        <div className="fixed inset-0 z-50 flex overflow-y-auto bg-black bg-opacity-80 p-4 backdrop-blur-sm"
             role="dialog" aria-modal="true" aria-labelledby="auth-title"
             onKeyDown={e => { if (e.key === 'Escape' && !busy) onClose(); }}>
            <div className="relative m-auto w-full max-w-md rounded-2xl border border-gray-700 bg-gray-800 p-6 shadow-2xl sm:p-8">
                <button onClick={onClose} disabled={busy} className="absolute top-3 right-4 p-2 text-gray-400 hover:text-white" aria-label="Close">✕</button>
                <h2 id="auth-title" className="mb-6 text-center text-3xl font-bold text-white">
                    {creating ? 'Create Account' : 'Welcome Back'}
                </h2>
                {error && <div role="alert" className="mb-4 rounded-lg bg-red-900/50 p-3 text-sm text-red-200">{error}</div>}
                {message && <div role="status" className="mb-4 rounded-lg bg-green-900/50 p-3 text-sm text-green-200">{message}</div>}
                <form onSubmit={submit} className="flex flex-col gap-4">
                    <input type="text" name="username" autoComplete="username" placeholder="Username" aria-label="Username"
                           autoFocus required disabled={busy} minLength={3} maxLength={24} spellCheck={false} autoCapitalize="none"
                           value={username} onChange={e => setUsername(e.target.value)}
                           className="rounded-lg border border-gray-600 bg-gray-900 p-3 text-white focus:border-blue-500 focus:outline-none" />
                    <input type="password" name="password" aria-label="Password" placeholder="Password" required disabled={busy}
                           autoComplete={creating ? 'new-password' : 'current-password'} minLength={creating ? 8 : undefined} maxLength={128}
                           value={password} onChange={e => setPassword(e.target.value)}
                           className="rounded-lg border border-gray-600 bg-gray-900 p-3 text-white focus:border-blue-500 focus:outline-none" />
                    {creating && <p className="text-sm text-gray-300">Use a nickname and a unique game password of at least 8 characters. This game uses a shared Render server.</p>}
                    <button type="submit" disabled={busy} className="mt-2 rounded-lg bg-blue-600 py-3 font-bold text-white shadow-lg hover:bg-blue-700 disabled:opacity-70">
                        {busy ? 'Connecting…' : creating ? 'Register' : 'Login'}
                    </button>
                    {busy && <span role="status" className="text-sm text-gray-300">The game server may take a minute to wake up.</span>}
                </form>
                <div className="mt-6 text-center text-sm text-gray-300">
                    {creating ? 'Already have an account? ' : "Don't have an account? "}
                    <button disabled={busy} onClick={switchForm} className="font-semibold text-blue-300 hover:underline">{creating ? 'Login' : 'Create one'}</button>
                </div>
            </div>
        </div>
    );
};

export default AuthModal;
