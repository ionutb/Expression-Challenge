export class BaseInputAdapter extends EventTarget {
  mount(_container) { throw new Error('Implement mount(container)'); }
  reset() { throw new Error('Implement reset()'); }
  destroy() { throw new Error('Implement destroy()'); }
}
