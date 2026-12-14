// Plain tsc needs a module type for SFC imports; vue-tsc checks the actual templates.
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent
  export default component
}
