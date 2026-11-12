import {useConfigStore} from '@/stores/config'
import {useAuthStore} from '@/stores/auth'
import {removeToken} from '@/helpers/auth'
import {configureApiClient} from '@/client/http'
import {queryClient} from '@/client/queryClient'
import {
	getApiBaseUrl,
	InvalidApiUrlProvidedError,
	NoApiUrlProvidedError,
	normalizeApiUrl,
} from '@/helpers/apiUrl'

const API_DEFAULT_PORT = '3456'

export const ERROR_NO_API_URL = 'noApiUrlProvided'

export const API_URL_STORAGE_KEY = 'API_URL'
// Marks the stored api url as one the user (or the desktop app) picked on purpose, as opposed to
// one merely derived from what index.html shipped. Only explicit urls are worth remembering: a
// derived one outlives the visit it came from and pins the client to whatever host that visit
// resolved to, which breaks deployments reachable under several addresses (lan ip, vpn, proxy).
export const API_URL_EXPLICIT_STORAGE_KEY = 'API_URL_EXPLICIT'

/** 'explicit' remembers a successfully checked url across reloads, 'none' only for this session. */
export type ApiUrlPersistence = 'explicit' | 'none'

function candidateUrls(pUrl: string): string[] {
	let url = normalizeApiUrl(pUrl)
	if (url === '' || url.startsWith('/')) {
		url = window.location.host + url
	}

	if (!url.startsWith('http://') && !url.startsWith('https://')) {
		url = `${window.location.protocol}//${url}`
	}

	let urlToCheck: URL
	try {
		urlToCheck = new URL(url)
	} catch {
		throw new InvalidApiUrlProvidedError()
	}

	const candidates = [normalizeApiUrl(urlToCheck.toString())]
	if (urlToCheck.port !== API_DEFAULT_PORT) {
		urlToCheck.port = API_DEFAULT_PORT
		candidates.push(normalizeApiUrl(urlToCheck.toString()))
	}
	return candidates
}

function resolveApiRoot(url: string): string | null {
	try {
		return new URL(normalizeApiUrl(url) || '/', window.location.href).href
	} catch {
		return null
	}
}

export const checkAndSetApiUrl = (
	pUrl: string | undefined | null,
	persistence: ApiUrlPersistence = 'explicit',
): Promise<string> => {
	if (pUrl === null || typeof pUrl === 'undefined') {
		throw new NoApiUrlProvidedError()
	}

	const candidates = candidateUrls(pUrl)
	const oldUrl = window.API_URL
	const oldApiBase = typeof oldUrl === 'string' ? getApiBaseUrl() : null
	const configStore = useConfigStore()

	let probe: Promise<boolean> = Promise.reject(new InvalidApiUrlProvidedError())
	for (const candidate of candidates) {
		probe = probe.catch(() => {
			window.API_URL = candidate
			return configStore.update()
		})
	}

	return probe
		.catch(e => {
			console.warn(`Could not fetch 'info' from the provided endpoint ${pUrl}.`)
			window.API_URL = oldUrl
			throw e
		})
		.then(success => {
			if (success) {
				if (getApiBaseUrl() !== oldApiBase) {
					configureApiClient()
					queryClient.clear()
				}
				// Tokens belong to the stored server. Not oldUrl: boot starts from index.html's value.
				const storedUrl = localStorage.getItem('API_URL')
				if (storedUrl !== null && resolveApiRoot(storedUrl) !== resolveApiRoot(window.API_URL)) {
					removeToken()
					const authStore = useAuthStore()
					authStore.setAuthenticated(false)
					authStore.setSession(null)
				}
				if (persistence === 'explicit') {
					localStorage.setItem(API_URL_STORAGE_KEY, window.API_URL)
					localStorage.setItem(API_URL_EXPLICIT_STORAGE_KEY, 'true')
				}
				return window.API_URL
			}

			throw new InvalidApiUrlProvidedError()
		})
}
