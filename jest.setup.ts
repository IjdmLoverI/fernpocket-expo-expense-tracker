import 'react-native-gesture-handler/jestSetup';
import { setUpTests } from 'react-native-reanimated';

// Gesture Handler 3 asks Worklets for the UI runtime at import time; the official mock provides one.
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/lib/module/mock'));

setUpTests();

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(async () => undefined) }));

// Icon fonts are assets Jest cannot load. Icons are decorative here (controls carry their own labels).
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null }));
