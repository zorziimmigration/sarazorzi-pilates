// O site da Sara abre na raiz do domínio próprio. O app continua em app. e no endereço antigo, sem mudança para quem já instalou.
export const SITE_HOST = "studiosarazorzi.com.br";
export const SITE_URL = `https://${SITE_HOST}`;
export const APP_LOGIN = `https://app.${SITE_HOST}/entrar`;
const bare = (host: string | null) => (host ?? "").toLowerCase().split(":")[0];
export const isSiteHost = (host: string | null) => bare(host) === SITE_HOST;
export const isWwwHost = (host: string | null) => bare(host) === `www.${SITE_HOST}`;
