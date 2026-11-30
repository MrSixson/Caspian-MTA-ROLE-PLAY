const search = document.querySelector('#faq-search');
const items = [...document.querySelectorAll('.faq-item')];
const count = document.querySelector('#faq-count');
const empty = document.querySelector('#faq-empty');
if (search) {
  search.addEventListener('input', () => {
    const query = search.value.trim().toLocaleLowerCase('fa');
    let visible = 0;
    items.forEach((item) => {
      const match = item.textContent.toLocaleLowerCase('fa').includes(query);
      item.hidden = !match;
      if (match) visible += 1;
    });
    if (count) count.textContent = `${visible} پاسخ`;
    if (empty) empty.classList.toggle('hidden', visible !== 0);
  });
}