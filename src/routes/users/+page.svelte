<script>
	import { onMount } from 'svelte';
	import { Pencil, Plus } from 'lucide-svelte';
	import ConfirmDelete from '$lib/components/ConfirmDelete.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import PasswordInput from '$lib/components/PasswordInput.svelte';
	import Toggle from '$lib/components/Toggle.svelte';
	import { deleteUser, listUsers, saveUser } from '$lib/services/users.js';
	import { session, signIn } from '$lib/session.svelte.js';
	import { showToast } from '$lib/toast.svelte.js';

	let users = $state([]);
	let error = $state('');
	let form = $state(null);
	let formError = $state('');
	let busy = $state(false);
	let deleting = $state(null);

	const isSelf = (user) => user.id === session.user.id;

	async function load() {
		try {
			users = await listUsers();
		} catch (e) {
			error = e.message;
		}
	}
	onMount(load);

	function edit(user) {
		formError = '';
		form = user
			? { ...user, password: '', active: user.active === 1 }
			: { username: '', password: '', role: 'cashier', active: true };
	}

	async function save(event) {
		event.preventDefault();
		busy = true;
		formError = '';
		try {
			const saved = await saveUser($state.snapshot(form));
			if (saved && isSelf(saved)) signIn(saved);
			form = null;
			showToast(`${saved?.username ?? 'User'} saved`);
			await load();
		} catch (e) {
			formError = e.message;
		} finally {
			busy = false;
		}
	}
</script>

<div class="mx-auto max-w-4xl p-4 md:p-6">
	<div class="flex items-center justify-between">
		<h1 class="text-3xl font-extrabold tracking-tight">Users</h1>
		<button type="button" class="btn-primary" onclick={() => edit()}
			><Plus size={18} />Add user</button
		>
	</div>
	<p class="text-muted mt-2 text-sm">
		Admins can open everything. Cashiers can open POS and their own sales for today.
	</p>
	{#if error}<p class="text-danger mt-4" role="alert">{error}</p>{/if}

	<ul class="panel divide-line mt-4 divide-y">
		{#each users as user (user.id)}
			<li class="flex items-center gap-3 py-2.5 pr-2 pl-3">
				<span
					class="font-display inline-flex size-11 shrink-0 items-center justify-center rounded-full text-lg font-bold uppercase {user.role ===
					'admin'
						? 'bg-mango'
						: 'bg-brand-soft'}"
					aria-hidden="true">{user.username[0]}</span
				>
				<div class="min-w-0 flex-1">
					<p class="font-semibold break-words">{user.username}{isSelf(user) ? ' (you)' : ''}</p>
					<p class="text-muted text-sm">
						{user.role === 'admin' ? 'Admin' : 'Cashier'}{user.active ? '' : ' · Cannot sign in'}
					</p>
				</div>
				<button
					type="button"
					class="btn-icon"
					aria-label="Edit {user.username}"
					onclick={() => edit(user)}><Pencil size={18} /></button
				>
			</li>
		{/each}
	</ul>
</div>

{#if form}
	<Modal title={form.id ? 'Edit user' : 'Add user'} onclose={() => (form = null)}>
		<form class="space-y-4" onsubmit={save}>
			<label class="block">
				<span class="text-sm font-medium">Username</span>
				<input
					class="field mt-1"
					bind:value={form.username}
					autocapitalize="none"
					autocomplete="off"
					required
				/>
			</label>
			<PasswordInput
				label={form.id ? 'New password' : 'Password'}
				bind:value={form.password}
				autocomplete="new-password"
				required={!form.id}
				hint={form.id ? 'Leave blank to keep the current password.' : ''}
			/>
			{#if !form.id || form.id !== session.user.id}
				<label class="block">
					<span class="text-sm font-medium">Role</span>
					<select class="field mt-1" bind:value={form.role}>
						<option value="cashier">Cashier</option>
						<option value="admin">Admin</option>
					</select>
				</label>
				<Toggle label="Can sign in" bind:checked={form.active} />
			{/if}
			{#if formError}<p class="text-danger" role="alert">{formError}</p>{/if}
			<div class="grid gap-2">
				<button class="btn-primary w-full" disabled={busy}>Save</button>
				{#if form.id && !isSelf(form)}
					<button
						type="button"
						class="text-danger min-h-11 font-semibold"
						onclick={() => {
							deleting = users.find((u) => u.id === form.id);
							form = null;
						}}>Delete user</button
					>
				{/if}
			</div>
		</form>
	</Modal>
{/if}

{#if deleting}
	<ConfirmDelete
		title="Delete user"
		message="Delete {deleting.username}? Their past sales are kept."
		onclose={() => (deleting = null)}
		onconfirm={async () => {
			await deleteUser(deleting.id);
			deleting = null;
			await load();
		}}
	/>
{/if}
