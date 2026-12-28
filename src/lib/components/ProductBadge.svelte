<script>
	import { productIcon } from '$lib/utils/look.js';

	let { name, category = '', tone = 'bg-canvas' } = $props();
	const Icon = $derived(productIcon(name, category));
</script>

<span
	class="{tone} inline-flex size-11 shrink-0 items-center justify-center rounded-lg"
	aria-hidden="true"
>
	<Icon size={22} strokeWidth={1.75} />
</span>
