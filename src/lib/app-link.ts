/** Link do app para mensagens. Usa sempre o endereço oficial, mesmo que a Sara esteja com o app aberto no endereço antigo. */
export const appLink = (path: string) => (process.env.NEXT_PUBLIC_APP_URL || window.location.origin) + path;
