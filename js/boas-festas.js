(() => {
    const header = document.querySelector('body > header');
    if (!header) return;

    const banner = document.createElement('aside');
    banner.setAttribute('aria-label', 'Mensagem de fim de ano');
    banner.className = 'flex shrink-0 flex-wrap items-baseline justify-center gap-x-3 gap-y-1 border-b border-amber-300/40 bg-slate-900 px-4 py-3 text-center';
    banner.innerHTML = `
        <p class="text-sm font-bold leading-snug text-amber-200"><span aria-hidden="true" class="mr-1">✦</span> Boas Festas e um Feliz 2027!</p>
        <p class="text-sm leading-snug text-slate-100">A TurboSul agradece a todos os colaboradores pela dedicação e pelo trabalho em 2026. Que o novo ano traga saúde e conquistas para vocês e suas famílias!</p>
    `;
    header.after(banner);
})();
