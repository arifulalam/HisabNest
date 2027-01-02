import { registerRootComponent } from 'expo';
import { createElement } from 'react';

import App from './App';
import { LockGate } from './src/Lock';

// The lock wraps the whole app, so nothing is shown before unlocking.
registerRootComponent(() => createElement(LockGate, null, createElement(App)));
