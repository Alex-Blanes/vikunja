import {useConfigStore} from '@/stores/config'

const API_DEFAULT_PORT = '3456'
const API_PATH_SUFFIX = '/api/v1'

export const ERROR_NO_API_URL = 'noApiUrlProvided'

export const API_URL_STORAGE_KEY = 'API_URL'
// Marks the stored api url as one the user (or the desktop app) picked on purpose, as opposed to
// one we merely derived from the url index.html shipped. Only explicit urls are worth remembering:
// a derived one would outlive the deployment it was derived from and keep sending the client to a
// host that may no longer be the right one — or reachable at all.
export const API_URL_EXPLICIT_STORAGE_KEY = 'API_URL_EXPLICIT'

export class NoApiUrlProvidedError extends Error {
	constructor() {
		super()
		this.message = 'No API URL provided'
		this.name = 'NoApiUrlProvidedError'
	}
}

export class InvalidApiUrlProvidedError extends Error {
	constructor() {
		super()
		this.message = 'The provided API URL is invalid.'
		this.name = 'InvalidApiUrlProvidedError'
	}
}

/**
 * Join a base pathname with the API_DEFAULT_PATH, normalizing slashes between them.
 */
function joinPath(base: string, suffix: string): string {
	const normalizedBase = base.endsWith('/') ? base.slice(0, -1) : base
	return normalizedBase + suffix
}

/**
 * Check whether a pathname already ends with the API default path,
 * with or without a trailing slash.
 */
function hasApiPath(pathname: string): boolean {
	const clean = pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
	return clean.endsWith(API_PATH_SUFFIX)
}

/**
 * Whether a successfully checked url should be remembered across reloads.
 * 'explicit' persists it, 'none' only sets it for the current session.
 */
export type ApiUrlPersistence = 'explicit' | 'none'

export const checkAndSetApiUrl = (pUrl: string | undefined | null, persistence: ApiUrlPersistence = 'explicit'): Promise<string> => {
	let url = pUrl
	if (url === '' || url === null || typeof url === 'undefined') {
		throw new NoApiUrlProvidedError()
	}

	if (url.startsWith('/')) {
		url = window.location.host + url
	}

	// Check if the url has a http prefix
	if (
		!url.startsWith('http://') &&
		!url.startsWith('https://')
	) {
		url = `${window.location.protocol}//${url}`
	}
	
	let urlToCheck: URL
	try {
		urlToCheck = new URL(url)
		// eslint-disable-next-line @typescript-eslint/no-unused-vars
	} catch (e) {
		throw new InvalidApiUrlProvidedError()
	}

	const origPathname = urlToCheck.pathname

	const oldUrl = window.API_URL
	window.API_URL = urlToCheck.toString()

	const configStore = useConfigStore()

	// Check if the api is reachable at the provided url
	return configStore.update()
		.catch(e => {
			console.warn(`Could not fetch 'info' from the provided endpoint ${pUrl} on ${window.API_URL}/info. Some automatic fallback will be tried.`)
			// Check if it is reachable at the base path + /api/v1 via http
			if (!hasApiPath(urlToCheck.pathname)) {
				urlToCheck.pathname = joinPath(urlToCheck.pathname, API_PATH_SUFFIX)
				window.API_URL = urlToCheck.toString()
				return configStore.update()
			}
			throw e
		})
		.catch(e => {
			// Check if it is reachable at the base path + /api/v1 via https
			urlToCheck.pathname = origPathname
			if (!hasApiPath(urlToCheck.pathname)) {
				urlToCheck.pathname = joinPath(urlToCheck.pathname, API_PATH_SUFFIX)
				window.API_URL = urlToCheck.toString()
				return configStore.update()
			}
			throw e
		})
		.catch(e => {
			// Check if it is reachable at port API_DEFAULT_PORT and https
			if (urlToCheck.port !== API_DEFAULT_PORT) {
				urlToCheck.port = API_DEFAULT_PORT
				window.API_URL = urlToCheck.toString()
				return configStore.update()
			}
			throw e
		})
		.catch(e => {
			// Check if it is reachable at :API_DEFAULT_PORT with base path + /api/v1
			urlToCheck.pathname = origPathname
			if (!hasApiPath(urlToCheck.pathname)) {
				urlToCheck.pathname = joinPath(urlToCheck.pathname, API_PATH_SUFFIX)
				window.API_URL = urlToCheck.toString()
				return configStore.update()
			}
			throw e
		})
		.catch(e => {
			window.API_URL = oldUrl
			throw e
		})
		.then(success => {
			if (success) {
				if (persistence === 'explicit') {
					localStorage.setItem(API_URL_STORAGE_KEY, window.API_URL)
					localStorage.setItem(API_URL_EXPLICIT_STORAGE_KEY, 'true')
				}
				return window.API_URL
			}

			throw new InvalidApiUrlProvidedError()
		})
}
