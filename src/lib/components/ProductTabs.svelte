<script>
	import { page } from '$app/state';

	const tabs = [
		{ href: '/products', label: 'Products' },
		{ href: '/products/categories', label: 'Categories' }
	];
</script>

<nav
	aria-label="Products and categories"
	class="border-line flex w-fit rounded-lg border bg-white p-1"
>
	{#each tabs as { href, label } (href)}
		{@const current = page.url.pathname === href}
		<a
			{href}
			aria-current={current ? 'page' : undefined}
			class="flex min-h-10 items-center rounded-md px-4 text-sm font-semibold {current
				? 'bg-brand text-white'
				: ''}">{label}</a
		>
	{/each}
</nav>
