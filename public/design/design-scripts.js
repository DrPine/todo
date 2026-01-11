// Design Documentation Interactive Features

document.addEventListener('DOMContentLoaded', () => {
  initCollapsibleSections();
  initCopyButtons();
  initMobileMenu();
  initSmoothScrolling();
  highlightActiveNavLink();
  loadCollapsibleState();
});

// ==================================
// Collapsible Sections
// ==================================

function initCollapsibleSections() {
  const collapsibles = document.querySelectorAll('.collapsible-header');

  collapsibles.forEach(header => {
    header.addEventListener('click', () => {
      const collapsible = header.closest('.collapsible');
      const wasOpen = collapsible.classList.contains('open');

      // Toggle the section
      collapsible.classList.toggle('open');

      // Save state to sessionStorage
      const sectionId = collapsible.getAttribute('data-section-id');
      if (sectionId) {
        sessionStorage.setItem(`collapsible-${sectionId}`, !wasOpen);
      }
    });
  });
}

function loadCollapsibleState() {
  const collapsibles = document.querySelectorAll('.collapsible');

  collapsibles.forEach(collapsible => {
    const sectionId = collapsible.getAttribute('data-section-id');
    if (sectionId) {
      const savedState = sessionStorage.getItem(`collapsible-${sectionId}`);
      if (savedState === 'true') {
        collapsible.classList.add('open');
      } else if (savedState === 'false') {
        collapsible.classList.remove('open');
      }
      // If no saved state and has 'open' class by default, keep it
    }
  });
}

// ==================================
// Copy to Clipboard
// ==================================

function initCopyButtons() {
  const copyButtons = document.querySelectorAll('.copy-button');

  copyButtons.forEach(button => {
    button.addEventListener('click', async () => {
      const codeBlock = button.closest('.code-block-wrapper').querySelector('code');
      const textToCopy = codeBlock.textContent;

      try {
        await navigator.clipboard.writeText(textToCopy);

        // Visual feedback
        const originalText = button.textContent;
        button.textContent = 'Copied!';
        button.classList.add('copied');

        setTimeout(() => {
          button.textContent = originalText;
          button.classList.remove('copied');
        }, 2000);
      } catch (err) {
        console.error('Failed to copy:', err);
        button.textContent = 'Failed';
        setTimeout(() => {
          button.textContent = 'Copy';
        }, 2000);
      }
    });
  });
}

// ==================================
// Mobile Menu Toggle
// ==================================

function initMobileMenu() {
  const menuToggle = document.querySelector('.mobile-menu-toggle');
  const sidebar = document.querySelector('.doc-sidebar');

  if (menuToggle && sidebar) {
    menuToggle.addEventListener('click', () => {
      sidebar.classList.toggle('mobile-visible');

      // Update button text
      const isVisible = sidebar.classList.contains('mobile-visible');
      menuToggle.textContent = isVisible ? '✕' : '☰';
    });

    // Close sidebar when clicking a link on mobile
    const navLinks = sidebar.querySelectorAll('.nav-links a');
    navLinks.forEach(link => {
      link.addEventListener('click', () => {
        if (window.innerWidth <= 768) {
          sidebar.classList.remove('mobile-visible');
          menuToggle.textContent = '☰';
        }
      });
    });

    // Close sidebar when clicking outside on mobile
    document.addEventListener('click', (e) => {
      if (window.innerWidth <= 768) {
        if (!sidebar.contains(e.target) && !menuToggle.contains(e.target)) {
          sidebar.classList.remove('mobile-visible');
          menuToggle.textContent = '☰';
        }
      }
    });
  }
}

// ==================================
// Smooth Scrolling
// ==================================

function initSmoothScrolling() {
  const links = document.querySelectorAll('a[href^="#"]');

  links.forEach(link => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (href === '#') return;

      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });

        // Update URL without jumping
        history.pushState(null, '', href);
      }
    });
  });
}

// ==================================
// Active Navigation Link
// ==================================

function highlightActiveNavLink() {
  const currentPath = window.location.pathname;
  const navLinks = document.querySelectorAll('.nav-links a');

  navLinks.forEach(link => {
    const linkPath = new URL(link.href).pathname;

    if (linkPath === currentPath) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });
}

// ==================================
// Utility: Create Code Block
// ==================================

function createCodeBlock(code, language = 'javascript', filename = '') {
  const wrapper = document.createElement('div');
  wrapper.className = 'code-block-wrapper';

  const header = document.createElement('div');
  header.className = 'code-block-header';

  const langLabel = document.createElement('span');
  langLabel.className = 'code-language';
  langLabel.textContent = filename || language;

  const copyBtn = document.createElement('button');
  copyBtn.className = 'copy-button';
  copyBtn.textContent = 'Copy';

  header.appendChild(langLabel);
  header.appendChild(copyBtn);

  const pre = document.createElement('pre');
  pre.className = `language-${language}`;

  const codeEl = document.createElement('code');
  codeEl.className = `language-${language}`;
  codeEl.textContent = code;

  pre.appendChild(codeEl);
  wrapper.appendChild(header);
  wrapper.appendChild(pre);

  return wrapper;
}

// ==================================
// Utility: Create Collapsible Section
// ==================================

function createCollapsible(title, content, id, defaultOpen = false) {
  const collapsible = document.createElement('div');
  collapsible.className = `collapsible${defaultOpen ? ' open' : ''}`;
  if (id) {
    collapsible.setAttribute('data-section-id', id);
  }

  const header = document.createElement('div');
  header.className = 'collapsible-header';

  const titleEl = document.createElement('div');
  titleEl.className = 'collapsible-title';
  titleEl.textContent = title;

  const icon = document.createElement('span');
  icon.className = 'collapsible-icon';
  icon.textContent = '▶';

  header.appendChild(titleEl);
  header.appendChild(icon);

  const contentWrapper = document.createElement('div');
  contentWrapper.className = 'collapsible-content';

  const body = document.createElement('div');
  body.className = 'collapsible-body';

  if (typeof content === 'string') {
    body.innerHTML = content;
  } else {
    body.appendChild(content);
  }

  contentWrapper.appendChild(body);
  collapsible.appendChild(header);
  collapsible.appendChild(contentWrapper);

  return collapsible;
}

// ==================================
// Utility: Create Info Box
// ==================================

function createInfoBox(title, content, type = 'info') {
  const box = document.createElement('div');
  box.className = `info-box ${type}`;

  if (title) {
    const titleEl = document.createElement('div');
    titleEl.className = 'info-box-title';

    const icons = {
      info: 'ℹ️',
      warning: '⚠️',
      success: '✓',
      danger: '⚠'
    };

    titleEl.textContent = `${icons[type] || ''} ${title}`;
    box.appendChild(titleEl);
  }

  const contentEl = document.createElement('div');
  if (typeof content === 'string') {
    contentEl.innerHTML = content;
  } else {
    contentEl.appendChild(content);
  }
  box.appendChild(contentEl);

  return box;
}

// ==================================
// Scroll to Top on Page Load
// ==================================

window.addEventListener('load', () => {
  // If there's a hash in the URL, scroll to it
  if (window.location.hash) {
    setTimeout(() => {
      const target = document.querySelector(window.location.hash);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  } else {
    // Otherwise scroll to top
    window.scrollTo(0, 0);
  }
});

// ==================================
// Export utility functions for use in pages
// ==================================

window.DocUtils = {
  createCodeBlock,
  createCollapsible,
  createInfoBox
};
