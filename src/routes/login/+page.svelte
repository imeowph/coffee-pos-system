<script>
	import CupArt from '$lib/components/CupArt.svelte';
	import ForgotPassword from '$lib/components/ForgotPassword.svelte';
	import PasswordInput from '$lib/components/PasswordInput.svelte';
	import { createFirstAdmin, login } from '$lib/services/users.js';
	import { session, signIn } from '$lib/session.svelte.js';

	let username = $state('');
	let password = $state('');
	let confirmation = $state('');
	let error = $state('');
	let busy = $state(false);
	let forgot = $state(false);

	async function submit(event) {
		event.preventDefault();
		error = '';
		if (session.needsSetup && password !== confirmation) {
			error = 'The passwords do not match.';
			return;
		}
		busy = true;
		try {
			const user = session.needsSetup
				? await createFirstAdmin({ username, password })
				: await login(username, password);
			if (user) signIn(user);
			else error = 'Wrong username or password.';
		} catch (e) {
			error = e.message;
		} finally {
			busy = false;
		}
	}
</script>

<main class="bg-brand sm:short:flex-row flex min-h-dvh flex-col md:flex-row">
	<div class="flex flex-col items-center justify-center px-6 pt-8 pb-4 text-white md:flex-1">
		<div class="short:w-40 w-44 md:w-80"><CupArt /></div>
		<p class="font-display text-3xl font-extrabold tracking-tight md:mt-4 md:text-5xl">Ward Cafe</p>
	</div>
	<div
		class="bg-canvas flex flex-1 flex-col rounded-t-3xl p-6 pt-8 md:justify-center md:rounded-none md:p-12"
	>
		<div class="mx-auto w-full max-w-sm">
			<h1 class="text-2xl font-bold">{session.needsSetup ? 'Set up your cafe' : 'Welcome back'}</h1>
			<p class="text-muted mt-1">
				{session.needsSetup
					? 'Create the admin account. Keep the password safe.'
					: 'Sign in to start.'}
			</p>

			<form class="mt-6 space-y-4" onsubmit={submit}>
				<label class="block">
					<span class="text-sm font-medium">Username</span>
					<input
						class="field mt-1"
						bind:value={username}
						autocapitalize="none"
						autocomplete="username"
						required
					/>
				</label>
				<PasswordInput
					label="Password"
					bind:value={password}
					autocomplete={session.needsSetup ? 'new-password' : 'current-password'}
				/>
				{#if session.needsSetup}
					<PasswordInput
						label="Repeat password"
						bind:value={confirmation}
						autocomplete="new-password"
					/>
				{/if}
				{#if error}<p class="text-danger" role="alert">{error}</p>{/if}
				<button class="btn-primary min-h-13 w-full text-lg" disabled={busy}>
					{session.needsSetup ? 'Create account' : 'Sign in'}
				</button>
			</form>
			{#if !session.needsSetup}
				<button
					type="button"
					class="text-brand mt-3 min-h-11 w-full font-semibold"
					onclick={() => (forgot = true)}
				>
					Forgot password?
				</button>
			{/if}
		</div>
	</div>
</main>

{#if forgot}
	<ForgotPassword onclose={() => (forgot = false)} />
{/if}
