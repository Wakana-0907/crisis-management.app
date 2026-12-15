import { createContext, useContext } from 'react';

// 画面ぜんぶで使う、年齢・画面移動などの共有
export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
