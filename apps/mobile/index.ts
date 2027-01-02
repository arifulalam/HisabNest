import { registerRootComponent } from 'expo';
import { createElement } from 'react';

import App from './App';
import { LockGate } from './src/Lock';
import Splash from './src/Splash';

// Splash first, then the lock, so nothing private is shown before unlocking.
registerRootComponent(() => createElement(Splash, null, createElement(LockGate, null, createElement(App))));
