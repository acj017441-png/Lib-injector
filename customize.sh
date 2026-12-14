#!/system/bin/sh
SKIPUNZIP=0

ui_print "- Setting up Lib Injector..."

mkdir -p $MODPATH/libs
chmod 755 $MODPATH/libs

# Preserve existing settings on module update
OLD_DIR="/data/adb/modules/libinjector"
if [ -d "$OLD_DIR" ]; then
    [ -f "$OLD_DIR/config.txt" ] && cp "$OLD_DIR/config.txt" "$MODPATH/config.txt"
    [ -f "$OLD_DIR/target.txt" ] && cp "$OLD_DIR/target.txt" "$MODPATH/target.txt"
    ui_print "- Restored previous config"
fi

if [ ! -f $MODPATH/config.txt ]; then
    echo "" > $MODPATH/config.txt
fi
if [ ! -f $MODPATH/target.txt ]; then
    echo "" > $MODPATH/target.txt
fi
chmod 644 $MODPATH/config.txt
chmod 644 $MODPATH/target.txt

ui_print "- Done. Reboot required."