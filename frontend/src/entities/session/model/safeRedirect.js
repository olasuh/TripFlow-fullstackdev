export function safeRedirect(from, user) {
    const fallback = user.role === 'admin' ? '/admin' : '/app';
    if (typeof from !== 'string' || !from ||
        !from.startsWith('/') ||
        from.startsWith('//') ||
        from.includes('\\')) {
        return fallback;
    }
    if (user.role === 'admin' &&
        (from === '/admin' || from.startsWith('/admin/'))) {
        return from;
    }
    if (user.role === 'user' &&
        (from === '/app' || from.startsWith('/app/'))) {
        return from;
    }
    return fallback;
}
