<svg viewBox="0 0 240 200" fill="none" aria-hidden="true" class="w-full">
	<circle cx="120" cy="104" r="84" fill="#875434" />
	<g stroke="#ffffff" stroke-width="7" stroke-linecap="round" class="steam">
		<path d="M96 62c-9-9 9-17 0-27" />
		<path d="M120 58c-9-10 9-20 0-31" />
		<path d="M144 62c-9-9 9-17 0-27" />
	</g>
	<path d="M166 94h9a21 21 0 0 1 0 42h-14" stroke="#ffffff" stroke-width="11" />
	<path d="M70 80h100v36a46 46 0 0 1-46 46h-8a46 46 0 0 1-46-46z" fill="#ffffff" />
	<path d="M70 80h100v9H70z" fill="#e6cdb3" />
	<rect x="50" y="166" width="140" height="11" rx="5.5" fill="#ffc145" />
</svg>

<style>
	.steam path {
		animation: steam 3.6s ease-in-out infinite;
	}
	.steam path:nth-child(2) {
		animation-delay: -1.2s;
	}
	.steam path:nth-child(3) {
		animation-delay: -2.4s;
	}
	@keyframes steam {
		50% {
			opacity: 0.35;
			transform: translateY(-5px);
		}
	}
</style>
