<script>
	import Modal from './Modal.svelte';
	import PasswordInput from './PasswordInput.svelte';
	import { resetAdminPassword, unlockRecovery } from '$lib/services/recovery.js';
	import { signIn } from '$lib/session.svelte.js';

	let { onclose } = $props();
	let key = $state('');
	let admins = $state(null);
	let id = $state('');
	let password = $state('');
	let error = $state('');
	let busy = $state(false);

	async function submit(event) {
		event.preventDefault();
		busy = true;
		error = '';
		try {
			if (admins) {
				signIn(await resetAdminPassword({ key, id, password }));
			} else {
				admins = await unlockRecovery(key);
				id = admins[0]?.id ?? '';
			}
		} catch (e) {
			error = e.message;
		} finally {
			busy = false;
		}
	}
</script>

<Modal title="Forgot password" {onclose}>
	<form class="space-y-4" onsubmit={submit}>
		{#if admins}
			<label class="block">
				<span class="text-sm font-medium">Admin account</span>
				<select class="field mt-1" bind:value={id}>
					{#each admins as admin (admin.id)}<option value={admin.id}>{admin.username}</option
						>{/each}
				</select>
			</label>
			<PasswordInput label="New password" bind:value={password} autocomplete="new-password" />
		{:else}
			<p>Admins can reset their password with the recovery key. Cashiers should ask an admin.</p>
			<PasswordInput label="Recovery key" bind:value={key} />
		{/if}
		{#if error}<p class="text-danger" role="alert">{error}</p>{/if}
		<button class="btn-primary w-full" disabled={busy}>
			{admins ? 'Save and sign in' : 'Continue'}
		</button>
	</form>
</Modal>
