import React from 'react';
import ReactDOM from 'react-dom';
import { App } from './App';

export function mount(container: HTMLElement) {
  ReactDOM.hydrate(<App />, container);
}

export function unmount(container: HTMLElement) {
  ReactDOM.unmountComponentAtNode(container);
}

export function focus(node: React.ReactInstance) {
  return ReactDOM.findDOMNode(node);
}
