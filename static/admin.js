(() => {
  const toast = msg => {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('visible');
    setTimeout(() => el.classList.remove('visible'), 3000);
  };

  const tabs = document.querySelectorAll('[data-tab]');
  const sectionByTab = {
    products: document.getElementById('adminProducts'),
    orders: document.getElementById('adminOrders'),
    'gift-cards': document.getElementById('adminGiftCards')
  };
  const activateTab = key => {
    tabs.forEach(item => item.classList.toggle('active', item.dataset.tab === key));
    Object.entries(sectionByTab).forEach(([name, section]) => {
      if (section) section.hidden = key !== name;
    });
  };
  tabs.forEach(tab => tab.addEventListener('click', () => {
    activateTab(tab.dataset.tab);
    if (tab.dataset.tab === 'gift-cards') history.replaceState(null, '', '#gift-cards');
    else history.replaceState(null, '', location.pathname);
  }));
  if (location.hash === '#gift-cards') activateTab('gift-cards');

  const form = document.getElementById('productForm');
  const msg = document.getElementById('productMessage');
  const table = document.getElementById('productsTable');
  const productType = document.getElementById('productType');
  const stockMode = document.getElementById('stockMode');
  const stockModeGroup = document.getElementById('stockModeGroup');
  const stockGroup = document.getElementById('stockFieldGroup');
  const exclusiveLimitGroup = document.getElementById('exclusiveLimitGroup');

  const syncProductFields = () => {
    const exclusive = productType?.value === 'exclusive';
    const unlimited = !exclusive && stockMode?.value === 'infinite';
    if (stockModeGroup) stockModeGroup.hidden = exclusive;
    if (stockGroup) stockGroup.hidden = exclusive || unlimited;
    if (exclusiveLimitGroup) exclusiveLimitGroup.hidden = !exclusive;
    if (form?.elements.stock) {
      form.elements.stock.disabled = exclusive || unlimited;
      form.elements.stock.required = !exclusive && !unlimited;
    }
    if (form?.elements.exclusive_limit) {
      form.elements.exclusive_limit.disabled = !exclusive;
      form.elements.exclusive_limit.required = exclusive;
    }
  };
  productType?.addEventListener('change', syncProductFields);
  stockMode?.addEventListener('change', syncProductFields);
  syncProductFields();

  const clearForm = () => {
    form.reset();
    form.elements.id.value = '';
    productType.value = 'regular';
    stockMode.value = 'limited';
    syncProductFields();
    form.hidden = true;
    msg.textContent = '';
    document.getElementById('newProductButton').textContent = '+ Nuevo producto';
  };

  document.getElementById('newProductButton')?.addEventListener('click', () => {
    if (!form.hidden && !form.elements.id.value) return clearForm();
    form.reset();
    form.elements.id.value = '';
    productType.value = 'regular';
    stockMode.value = 'limited';
    syncProductFields();
    form.hidden = false;
    document.getElementById('newProductButton').textContent = 'Cerrar formulario';
    form.scrollIntoView({behavior: 'smooth', block: 'center'});
  });
  document.getElementById('cancelProduct')?.addEventListener('click', clearForm);

  const splitList = value => String(value || '').split(',').map(item => item.trim()).filter(Boolean);
  form?.addEventListener('submit', async event => {
    event.preventDefault();
    msg.textContent = 'Guardando en MongoDB Atlas...';
    const data = new FormData(form);
    const id = String(data.get('id') || '');
    const type = String(data.get('product_type') || 'regular');
    const mode = type === 'exclusive' ? 'limited' : String(data.get('stock_mode') || 'limited');
    const payload = {
      name: data.get('name'),
      category: data.get('category'),
      description: data.get('description'),
      image: data.get('image'),
      price: Number(data.get('price')),
      product_type: type,
      stock_mode: mode,
      sizes: splitList(data.get('sizes')),
      colors: splitList(data.get('colors')),
      active: true
    };
    if (type === 'exclusive') {
      payload.exclusive_limit = Number(data.get('exclusive_limit'));
    } else {
      payload.stock = mode === 'infinite' ? 0 : Number(data.get('stock'));
    }
    try {
      const response = await fetch(id ? `/api/admin/products/${id}` : '/api/admin/products', {
        method: id ? 'PATCH' : 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No se pudo guardar el producto.');
      toast(type === 'exclusive' ? 'Edición exclusiva guardada en Atlas.' : 'Prenda normal guardada en Atlas.');
      location.reload();
    } catch (error) {
      msg.textContent = error.message;
    }
  });

  table?.addEventListener('click', async event => {
    const edit = event.target.closest('[data-edit-product]');
    const remove = event.target.closest('[data-delete-product]');
    const reactivate = event.target.closest('[data-reactivate-product]');

    if (edit) {
      const row = edit.closest('tr');
      const product = JSON.parse(row.dataset.product);
      form.hidden = false;
      form.elements.id.value = product.id;
      ['name', 'category', 'description', 'image', 'price', 'stock'].forEach(key => {
        if (form.elements[key]) form.elements[key].value = product[key] ?? '';
      });
      productType.value = product.product_type || 'regular';
      stockMode.value = product.stock_mode || 'limited';
      if (form.elements.exclusive_limit) form.elements.exclusive_limit.value = product.exclusive_limit ?? product.stock ?? 1;
      form.elements.sizes.value = (product.sizes || []).join(', ');
      form.elements.colors.value = (product.colors || []).join(', ');
      syncProductFields();
      document.getElementById('newProductButton').textContent = 'Cerrar formulario';
      form.scrollIntoView({behavior: 'smooth', block: 'center'});
    } else if (remove) {
      if (!confirm('¿Quitar este producto de la tienda? Los pedidos previos se conservan y podrás reactivarlo después.')) return;
      try {
        const response = await fetch(`/api/admin/products/${remove.dataset.deleteProduct}`, {method: 'DELETE'});
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'No se pudo quitar.');
        toast('Producto quitado de la tienda.');
        location.reload();
      } catch (error) { toast(error.message); }
    } else if (reactivate) {
      try {
        const response = await fetch(`/api/admin/products/${reactivate.dataset.reactivateProduct}`, {
          method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({active: true})
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'No se pudo reactivar.');
        toast('Producto reactivado.');
        location.reload();
      } catch (error) { toast(error.message); }
    }
  });

  const orderTable = document.getElementById('ordersTable');
  orderTable?.addEventListener('change', async event => {
    const select = event.target.closest('[data-order-status]');
    if (!select) return;
    const original = select.dataset.previous || select.value;
    try {
      const response = await fetch(`/api/admin/orders/${select.dataset.orderStatus}`, {
        method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({status: select.value})
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No se pudo actualizar.');
      toast('Estado del pedido actualizado.');
      setTimeout(() => location.reload(), 600);
    } catch (error) {
      toast(error.message);
      select.value = original;
    }
  });
  document.getElementById('refreshOrders')?.addEventListener('click', () => location.reload());

  const giftForm = document.getElementById('giftCardForm');
  const giftMessage = document.getElementById('giftCardMessage');
  giftForm?.addEventListener('submit', async event => {
    event.preventDefault();
    const button = document.getElementById('createGiftCardButton');
    const data = new FormData(giftForm);
    giftMessage.textContent = 'Creando tarjeta y guardando en MongoDB Atlas…';
    button.disabled = true;
    try {
      const response = await fetch('/api/admin/gift-cards', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({amount: Number(data.get('amount')), max_uses: Number(data.get('max_uses'))})
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'No se pudo crear la tarjeta.');
      const card = result.gift_card;
      giftMessage.innerHTML = `Tarjeta creada: <strong>${card.code}</strong>. El QR ya está guardado y listo para abrir.`;
      toast('Tarjeta de regalo VESTA creada.');
      setTimeout(() => { location.hash = '#gift-cards'; location.reload(); }, 900);
    } catch (error) {
      giftMessage.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
})();
