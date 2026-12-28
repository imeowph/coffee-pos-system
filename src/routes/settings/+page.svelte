<script>
	import { onMount } from 'svelte';
	import PasswordInput from '$lib/components/PasswordInput.svelte';
	import Toggle from '$lib/components/Toggle.svelte';
	import { changeRecoveryKey, usesDefaultKey } from '$lib/services/recovery.js';
	import { getSettings, saveSettings } from '$lib/services/settings.js';
	import { showToast } from '$lib/toast.svelte.js';

	let form = $state(null);
	let error = $state('');
	let defaultKey = $state(false);
	let busy = $state(false);
	let newKey = $state('');
	let keyError = $state('');

	onMount(async () => {
		try {
			form = await getSettings();
			defaultKey = await usesDefaultKey();
		} catch (e) {
			error = e.message;
		}
	});

	async function save(event) {
		event.preventDefault();
		busy = true;
		error = '';
		try {
			await saveSettings(form);
			form = await getSettings();
			showToast('Settings saved');
		} catch (e) {
			error = e.message;
		} finally {
			busy = false;
		}
	}

	async function saveKey(event) {
		event.preventDefault();
		busy = true;
		keyError = '';
		try {
			await changeRecoveryKey(newKey);
			newKey = '';
			defaultKey = false;
			showToast('Recovery key changed');
		} catch (e) {
			keyError = e.message;
		} finally {
			busy = false;
		}
	}
</script>

<div class="mx-auto max-w-xl p-4 md:p-6">
	<h1 class="text-3xl font-extrabold tracking-tight">Settings</h1>
	{#if form}
		<form class="mt-4 space-y-4" onsubmit={save}>
			<section class="panel space-y-4 p-4">
				<h2 class="text-lg font-bold">Device</h2>
				<label class="block">
					<span class="text-sm font-medium">Device name</span>
					<input class="field mt-1" bind:value={form.deviceName} required />
				</label>
				<Toggle label="This is the main device" bind:checked={form.isMain} />
				<p class="text-muted text-sm">
					Use one main device. It imports sales from the other devices, and it is where products are
					changed. The others export their sales and import the product list.
				</p>
			</section>
			<section class="panel space-y-4 p-4">
				<h2 class="text-lg font-bold">Receipt</h2>
				<label class="block">
					<span class="text-sm font-medium">Shop name</span>
					<input class="field mt-1" bind:value={form.shopName} required />
				</label>
				<label class="block">
					<span class="text-sm font-medium">Address</span>
					<input class="field mt-1" bind:value={form.shopAddress} />
				</label>
				<label class="block">
					<span class="text-sm font-medium">Message at the bottom</span>
					<input class="field mt-1" bind:value={form.receiptFooter} />
				</label>
			</section>
			<button class="btn-primary w-full" disabled={busy}>Save settings</button>
		</form>
	{/if}
	<div aria-live="polite">
		{#if error}<p class="text-danger mt-4">{error}</p>{/if}
	</div>

	<form class="panel mt-6 space-y-4 p-4" onsubmit={saveKey}>
		<h2 class="text-lg font-bold">Recovery key</h2>
		<p class="text-muted text-sm">
			Anyone with this key can reset an admin password on this device. Share it only with people you
			trust.
		</p>
		{#if defaultKey}
			<p class="bg-mango-milk rounded-lg p-3 text-sm font-medium">
				This device still uses the key the app came with. Change it before the cafe opens.
			</p>
		{/if}
		<PasswordInput label="New recovery key" bind:value={newKey} />
		<button class="btn w-full" disabled={busy}>Change recovery key</button>
		<div aria-live="polite">
			{#if keyError}<p class="text-danger">{keyError}</p>{/if}
		</div>
	</form>
</div>
