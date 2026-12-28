<script>
	import { Eye, EyeOff } from 'lucide-svelte';

	let { label, value = $bindable(), autocomplete = 'off', required = true, hint = '' } = $props();
	const id = $props.id();
	let visible = $state(false);
</script>

<div>
	<label for={id} class="text-sm font-medium">{label}</label>
	<div class="relative mt-1">
		<input
			{id}
			class="field pr-12"
			type={visible ? 'text' : 'password'}
			bind:value
			{autocomplete}
			{required}
			autocapitalize="none"
			spellcheck="false"
			aria-describedby={hint ? `${id}-hint` : undefined}
		/>
		<button
			type="button"
			class="btn-icon absolute top-0 right-0"
			aria-label={visible ? 'Hide text' : 'Show text'}
			onclick={() => (visible = !visible)}
		>
			{#if visible}<EyeOff size={20} />{:else}<Eye size={20} />{/if}
		</button>
	</div>
	{#if hint}<p id="{id}-hint" class="text-muted mt-1 text-sm">{hint}</p>{/if}
</div>
