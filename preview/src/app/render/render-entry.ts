import {
  Binding,
  ComponentRef,
  DirectiveWithBindings,
  Injector,
  inputBinding,
  outputBinding,
  OutputRef,
  reflectComponentType,
  Type,
  ViewContainerRef,
} from '@angular/core';
import { FormControl } from '@angular/forms';

import { inputValue } from '../registry/find-entry';
import { PreviewEntry } from '../registry/preview-entry';
import { contentNodes } from './content-nodes';
import { DirectiveHostComponent, DirectiveInputHostComponent } from './directive-host.component';
import { NEO_FORM_CONTROL, NeoFormControlDirective } from './neo-form-control.directive';

export interface RenderRequest {
  entry: PreviewEntry;
  type: Type<unknown>;
  /** Input values that are set. Inputs that are not here keep the component default. */
  args: Record<string, unknown>;
  content: string;
  control?: FormControl;
  /** A directive sits on an `<input>` (it needs a form control) instead of a plain element. */
  isInputHost?: boolean;
  /** Extra services, for example the dialog stand-ins (docs-stubs.ts). */
  injector?: Injector;
  onOutput: (name: string, payload: unknown) => void;
}

/** Required inputs with no value get their sample. Returns the notes for the error card. */
export function withRequiredSamples(entry: PreviewEntry, args: Record<string, unknown>): { args: Record<string, unknown>; missing: string[] } {
  const result = { ...args };
  const missing: string[] = [];
  for (const input of entry.inputs.filter((candidate) => candidate.required && !(candidate.name in args))) {
    if ('sample' in input) result[input.name] = input.sample;
    else missing.push(`${input.name}: ${input.type ?? 'unknown type'}`);
  }
  return { args: result, missing };
}

/** The injector of the new component: the extra services, plus the form control when there is one. */
function injectorOf(request: RenderRequest, outlet: ViewContainerRef): Injector | undefined {
  if (!request.control) return request.injector;
  const providers = [{ provide: NEO_FORM_CONTROL, useValue: request.control }];
  return Injector.create({ providers, parent: request.injector ?? outlet.injector });
}

/** A directive gets its inputs and outputs as bindings, because ComponentRef.setInput reaches only the component. */
function directiveBindings(request: RenderRequest): Binding[] {
  const known = new Map(request.entry.inputs.map((input) => [input.name, input]));
  const inputs = Object.entries(request.args).map(([name, value]) => inputBinding(name, () => inputValue(known.get(name), value)));
  const outputs = request.entry.outputs.map((output) => outputBinding(output.name, (payload: unknown) => request.onOutput(output.name, payload)));
  return [...inputs, ...outputs];
}

/** Sets each input value on the component. A value for an unknown input is skipped. */
export function applyInputs(ref: ComponentRef<unknown>, entry: PreviewEntry, args: Record<string, unknown>): void {
  for (const [name, value] of Object.entries(args)) {
    const input = entry.inputs.find((candidate) => candidate.name === name);
    if (input) ref.setInput(name, inputValue(input, value));
  }
}

/** Listens to every output of the component: EventEmitter, output() and model() all have `subscribe`. */
function listenToOutputs(ref: ComponentRef<unknown>, request: RenderRequest): void {
  const instance = ref.instance as Record<string, unknown>;
  for (const output of request.entry.outputs) {
    const emitter = instance[output.property] as Partial<OutputRef<unknown>> | undefined;
    const subscription = emitter?.subscribe?.((payload: unknown) => request.onOutput(output.name, payload));
    if (subscription) ref.onDestroy(() => subscription.unsubscribe());
  }
}

/**
 * The direct strategy (PLAN.md 5.3) with the nodes strategy for content: createComponent with
 * projectableNodes, then setInput for each input that has a value, then a subscription per output.
 * A directive sits on a host component. A form control gets NeoFormControlDirective.
 */
export function renderEntry(outlet: ViewContainerRef, request: RenderRequest): ComponentRef<unknown> {
  outlet.clear();
  const isDirective = request.entry.kind === 'directive';
  const directiveHost = request.isInputHost ? DirectiveInputHostComponent : DirectiveHostComponent;
  const hostType = isDirective ? directiveHost : request.type;
  const selectors = reflectComponentType(hostType)?.ngContentSelectors ?? [];
  const projectableNodes = contentNodes(request.content, selectors);
  const directives: (Type<unknown> | DirectiveWithBindings<unknown>)[] = [];
  if (isDirective) directives.push({ type: request.type, bindings: directiveBindings(request) });
  if (request.control) directives.push(NeoFormControlDirective);
  const ref = outlet.createComponent(hostType, { projectableNodes, directives, injector: injectorOf(request, outlet) });
  if (!isDirective) {
    applyInputs(ref, request.entry, request.args);
    listenToOutputs(ref, request);
  }
  ref.changeDetectorRef.detectChanges();
  return ref;
}
