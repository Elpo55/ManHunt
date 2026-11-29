/**
 * Clavier : hauteur courante et défilement automatique du champ actif.
 *
 * Depuis Android 15 (affichage « edge-to-edge » imposé), le système ne
 * redimensionne plus l'écran à l'ouverture du clavier : sans compensation, un
 * champ placé en bas de page se retrouve caché. Même comportement sur iOS.
 */
import { createContext, useContext, useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

export function useKeyboardHeight(): number {
  const [h, setH] = useState(0);
  useEffect(() => {
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const a = Keyboard.addListener(showEvt, (e) => setH(e.endCoordinates.height));
    const b = Keyboard.addListener(hideEvt, () => setH(0));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return h;
}

/** Fourni par <Screen> : fait défiler la page pour que le champ actif reste visible. */
export const KeyboardScrollContext = createContext<{ ensureVisible: () => void } | null>(null);
export const useKeyboardScroll = () => useContext(KeyboardScrollContext);
