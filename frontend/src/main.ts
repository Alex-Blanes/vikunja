import {createApp} from 'vue'

import pinia from './pinia'
import router from './router'
import App from './App.vue'
import {error, success} from './message'

// Notifications
import Notifications from '@kyvg/vue3-notification'

// PWA
import './registerServiceWorker'

// i18n
import {getBrowserLanguage, i18n, setLanguage} from './i18n'

import {API_URL_EXPLICIT_STORAGE_KEY, API_URL_STORAGE_KEY} from '@/helpers/checkAndSetApiUrl'

declare global {
	interface Window {
		API_URL: string;
		SENTRY_ENABLED?: boolean;
		SENTRY_DSN?: string;
		CUSTOM_LOGO_URL?: string;
		CUSTOM_LOGO_URL_DARK?: string;
	}
}

// Check if we have an api url in local storage and use it if that's the case.
// Only a url the user picked on purpose overrides the one index.html shipped — and in the desktop
// app, where index.html ships none, the stored one is the only source. A stored url that was merely
// derived from an earlier visit is dropped: it pins the client to whatever host that visit happened
// to resolve to, which is how a deployment reachable under several addresses ends up telling you it
// talks to the wrong one.
const apiUrlFromStorage = localStorage.getItem(API_URL_STORAGE_KEY)
const apiUrlIsExplicit = localStorage.getItem(API_URL_EXPLICIT_STORAGE_KEY) === 'true'
if (apiUrlFromStorage !== null && (apiUrlIsExplicit || window.API_URL === '')) {
	window.API_URL = apiUrlFromStorage
} else if (apiUrlFromStorage !== null) {
	localStorage.removeItem(API_URL_STORAGE_KEY)
}

// Make sure the api url does not contain a / at the end
if (window.API_URL.endsWith('/')) {
	window.API_URL = window.API_URL.slice(0, -1)
}

// directives
import focus from '@/directives/focus'
import tooltip from '@/directives/tooltip'
import 'floating-vue/dist/style.css'
import shortcut from '@/directives/shortcut'
import testid from '@/directives/testid'

// global components
import FontAwesomeIcon from '@/components/misc/Icon'
import Button from '@/components/input/Button.vue'
import Modal from '@/components/misc/Modal.vue'
import Card from '@/components/misc/Card.vue'

import {setupKeyboardModality} from '@/helpers/keyboardModality'

setupKeyboardModality()

// We're loading the language before creating the app so that it won't fail to load when the user's 
// language file is not yet loaded.
const browserLanguage = getBrowserLanguage()
setLanguage(browserLanguage).then(() => {
	const app = createApp(App)

	if (window.SENTRY_ENABLED) {
		try {
			import('./sentry').then(sentry => sentry.default(app, router))
		} catch (e) {
			console.error('Could not enable Sentry tracking', e)
		}
	}

	app.use(Notifications)

	app.directive('focus', focus)
	app.directive('tooltip', tooltip)
	app.directive('shortcut', shortcut)
	app.directive('cy', testid)

	app.component('Icon', FontAwesomeIcon)
	app.component('XButton', Button)
	app.component('Modal', Modal)
	app.component('Card', Card)

	app.config.errorHandler = (err, vm, info) => {
		if (import.meta.env.DEV) {
			console.error(err, vm, info)
		}
		error(err)
	}

	if (import.meta.env.DEV) {
		app.config.warnHandler = (msg) => {
			error(msg)
			throw msg
		}

		// https://stackoverflow.com/a/52076738/15522256
		window.addEventListener('error', (err) => {
			error(err)
			throw err
		})


		window.addEventListener('unhandledrejection', (err) => {
			// event.promise contains the promise object
			// event.reason contains the reason for the rejection
			error(err)
			throw err
		})
	}

	app.config.globalProperties.$message = {
		error,
		success,
	}

	app.use(pinia)
	app.use(router)
	app.use(i18n)

	app.mount('#app')
})
