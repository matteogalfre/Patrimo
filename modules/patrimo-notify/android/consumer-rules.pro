# R8 (activé par défaut depuis Expo 58) ne doit ni retirer ni renommer ces
# classes : Android et React Native les retrouvent par leur nom (rappels
# déjà programmés, widgets posés sur l'accueil).
-keep class expo.modules.patrimonotify.** { *; }
-keep class com.reactnativeandroidwidget.** { *; }
