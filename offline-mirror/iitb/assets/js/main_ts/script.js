//Main Slider speed
$('.carousel').carousel({
    interval: 4000,
    cycle: true,
});
// code for read more button in about us
// changes to read less & vice versa
function toggleReadMore(link) {
    var target = document.querySelector(link.getAttribute('data-bs-target'));
    var ariaExpanded = link.getAttribute('aria-expanded');
    if (ariaExpanded === 'false') {
        link.textContent = 'Read more';
        link.setAttribute('aria-expanded', 'true');
    }
    else {
        link.textContent = 'Read less';
        link.setAttribute('aria-expanded', 'false');
    }
}
// ==== for menu scroll
const pageLinks = document.querySelectorAll('.ud-menu-scroll');
pageLinks.forEach((elem) => {
    elem.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = elem.getAttribute('href');
        if (targetId) {
            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                    inline: 'nearest',
                });
            }
        }
    });
});
// Section menu active
function onScroll(event) {
    const sections = document.querySelectorAll('.ud-menu-scroll');
    const scrollPos = window.pageYOffset ||
        document.documentElement.scrollTop ||
        document.body.scrollTop;
    for (let i = 0; i < sections.length; i++) {
        const currLink = sections[i];
        const val = currLink.getAttribute('href');
        if (val) {
            const refElement = document.querySelector(val);
            const scrollTopMinus = scrollPos + 73;
            if (refElement instanceof HTMLElement) {
                if (refElement.offsetTop <= scrollTopMinus &&
                    refElement.offsetTop + refElement.offsetHeight >
                        scrollTopMinus) {
                    const activeLink = document.querySelector('.ud-menu-scroll.active');
                    if (activeLink) {
                        activeLink.classList.remove('active');
                    }
                    currLink.classList.add('active');
                }
                else {
                    currLink.classList.remove('active');
                }
            }
        }
    }
}
window.addEventListener('scroll', onScroll);
//# sourceMappingURL=script.js.map