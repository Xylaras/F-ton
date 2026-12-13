// Precisa vir antes de tudo: o supabase-js depende de URL/URLSearchParams completos.
import 'react-native-url-polyfill/auto';
import { registerRootComponent } from 'expo';

import App from './App';

registerRootComponent(App);
