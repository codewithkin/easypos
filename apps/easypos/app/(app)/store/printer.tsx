import { useCallback, useEffect, useRef, useState } from "react";
import { View, Pressable, ScrollView, ActivityIndicator, Switch } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { Text } from "@/components/ui/text";
import { BackButton } from "@/components/back-button";
import { useAuthStore } from "@/store/auth";
import { toast } from "@/lib/toast";
import { BRAND } from "@/lib/theme";
import { cn } from "@/lib/utils";
import {
    buildEscPosReceipt,
    disconnectPrinter,
    printReceiptBLE,
    PrinterError,
    scanForPrinters,
    selectPrinter,
    type DiscoveredPrinter,
    type ReceiptData,
} from "@/lib/thermal-printer";
import {
    forgetPrinter,
    getAutoPrint,
    getSavedPrinter,
    setAutoPrint,
    subscribeSavedPrinter,
    type SavedPrinter,
} from "@/lib/printer-storage";
import { receiptVerifyUrl } from "@/lib/urls";
import { formatDateTime } from "@easypos/utils";

function describeError(err: unknown): string {
    if (err instanceof PrinterError) {
        switch (err.code) {
            case "BLUETOOTH_OFF":
                return "Bluetooth is off. Turn it on and try again.";
            case "PERMISSION_DENIED":
                return "Bluetooth permission denied. Allow “Nearby devices” for EasyPOS in Settings.";
            case "NO_PRINTER_FOUND":
                return "No printer found. Make sure it's switched on and close to this phone.";
            case "NO_PRINT_CHARACTERISTIC":
                return "That device doesn't accept print jobs. Pick your receipt printer instead.";
            default:
                return err.message;
        }
    }
    return (err as any)?.message ?? "Something went wrong.";
}

export default function PrinterSetupScreen() {
    const insets = useSafeAreaInsets();
    const user = useAuthStore((s) => s.user);

    const [saved, setSaved] = useState<SavedPrinter | null>(null);
    const [devices, setDevices] = useState<DiscoveredPrinter[]>([]);
    const [scanning, setScanning] = useState(false);
    const [connectingId, setConnectingId] = useState<string | null>(null);
    const [testing, setTesting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [autoPrint, setAutoPrintState] = useState(true);
    const stopScanRef = useRef<(() => void) | null>(null);

    useEffect(() => {
        getAutoPrint().then(setAutoPrintState);
        getSavedPrinter().then(setSaved);
        return subscribeSavedPrinter(setSaved);
    }, []);

    useEffect(() => () => stopScanRef.current?.(), []);

    const startScan = useCallback(async () => {
        stopScanRef.current?.();
        setError(null);
        setDevices([]);
        setScanning(true);
        try {
            stopScanRef.current = await scanForPrinters(setDevices, 12_000);
            setTimeout(() => setScanning(false), 12_000);
        } catch (err) {
            setScanning(false);
            setError(describeError(err));
        }
    }, []);

    async function handlePick(device: DiscoveredPrinter) {
        stopScanRef.current?.();
        setScanning(false);
        setConnectingId(device.id);
        setError(null);
        try {
            await selectPrinter(device);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            toast.success("Printer saved", `${device.name} will be used for every receipt.`);
            setDevices([]);
        } catch (err) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setError(describeError(err));
        } finally {
            setConnectingId(null);
        }
    }

    async function handleForget() {
        await disconnectPrinter();
        await forgetPrinter();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        toast.success("Printer removed", "Pick a printer again to print receipts.");
    }

    async function handleTestPrint() {
        if (testing) return;
        setTesting(true);
        setError(null);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        try {
            const now = new Date().toISOString();
            const receiptData: ReceiptData = {
                orgName: user?.org.name ?? "EasyPOS",
                branchName: user?.branch?.name ?? "Main Branch",
                receiptNumber: "TEST-001",
                createdAt: formatDateTime(now),
                cashierName: user?.name ?? "Admin",
                items: [
                    { name: "Test Item A", qty: 2, unitPrice: 5, total: 10 },
                    { name: "Test Item B", qty: 1, unitPrice: 8.5, total: 8.5 },
                ],
                subtotal: 18.5,
                discount: 0,
                tax: 0,
                total: 18.5,
                paymentMethod: "Cash",
                currency: user?.org.currency,
                verifyUrl: receiptVerifyUrl("TEST-001"),
                receiptHeader: user?.org.receiptHeader,
                receiptFooter: user?.org.receiptFooter,
                note: "*** TEST RECEIPT - NOT A REAL SALE ***",
            };
            const { printerName } = await printReceiptBLE(buildEscPosReceipt(receiptData));
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            toast.success("Test printed", `Sent to ${printerName}`);
        } catch (err) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setError(describeError(err));
        } finally {
            setTesting(false);
        }
    }

    return (
        <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
            {/* Header */}
            <View className="flex-row items-center px-4 h-14 border-b border-border bg-card">
                <BackButton />
                <Text className="text-foreground font-semibold text-lg flex-1">Receipt Printer</Text>
            </View>

            <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
                {/* Current printer */}
                <View className="mx-5 mt-6 p-5 rounded-2xl bg-card border border-border gap-4">
                    <View className="flex-row items-center gap-3">
                        <View
                            className={cn(
                                "w-11 h-11 rounded-xl items-center justify-center",
                                saved ? "bg-primary/10" : "bg-muted",
                            )}
                        >
                            <Ionicons
                                name={saved ? "print" : "print-outline"}
                                size={22}
                                color={saved ? BRAND.brand : BRAND.dark}
                            />
                        </View>
                        <View className="flex-1">
                            <Text className="text-muted-foreground text-xs uppercase tracking-wider font-medium">
                                Your printer
                            </Text>
                            <Text className="text-foreground font-semibold text-base mt-0.5" numberOfLines={1}>
                                {saved ? saved.name : "No printer chosen yet"}
                            </Text>
                            {!saved && (
                                <Text className="text-muted-foreground text-xs mt-0.5">
                                    Pick it once — EasyPOS remembers it for every sale.
                                </Text>
                            )}
                        </View>
                        {saved && (
                            <Pressable onPress={handleForget} hitSlop={10} className="px-2 py-1">
                                <Text className="text-destructive text-sm font-medium">Forget</Text>
                            </Pressable>
                        )}
                    </View>

                    {saved && (
                        <View className="flex-row items-center justify-between gap-3 pt-1">
                            <View className="flex-1">
                                <Text className="text-foreground font-medium text-sm">Print after every sale</Text>
                                <Text className="text-muted-foreground text-xs mt-0.5">
                                    Receipts print automatically when a sale is completed.
                                </Text>
                            </View>
                            <Switch
                                value={autoPrint}
                                onValueChange={(v) => {
                                    setAutoPrintState(v);
                                    void setAutoPrint(v);
                                    Haptics.selectionAsync();
                                }}
                                trackColor={{ true: BRAND.brand, false: BRAND.mid }}
                                thumbColor="#FFFFFF"
                            />
                        </View>
                    )}

                    {saved && (
                        <Pressable
                            onPress={handleTestPrint}
                            disabled={testing}
                            className={cn(
                                "h-12 rounded-xl flex-row items-center justify-center gap-2",
                                testing ? "bg-primary/60" : "bg-primary",
                            )}
                        >
                            {testing ? (
                                <ActivityIndicator color="white" size="small" />
                            ) : (
                                <Ionicons name="receipt-outline" size={18} color="white" />
                            )}
                            <Text className="text-white font-semibold">
                                {testing ? "Printing…" : "Print test receipt"}
                            </Text>
                        </Pressable>
                    )}
                </View>

                {/* Find printers */}
                <View className="mx-5 mt-6 gap-3">
                    <View className="flex-row items-center justify-between">
                        <Text className="text-muted-foreground text-xs uppercase tracking-wider font-medium">
                            {saved ? "Use a different printer" : "Nearby printers"}
                        </Text>
                        {scanning && <ActivityIndicator size="small" color={BRAND.brand} />}
                    </View>

                    <Pressable
                        onPress={startScan}
                        disabled={scanning}
                        className={cn(
                            "h-12 rounded-xl flex-row items-center justify-center gap-2 border",
                            saved ? "border-border bg-card" : "border-primary bg-primary",
                        )}
                    >
                        <Ionicons name="bluetooth" size={18} color={saved ? BRAND.brand : "white"} />
                        <Text className={cn("font-semibold", saved ? "text-foreground" : "text-white")}>
                            {scanning ? "Searching…" : devices.length ? "Search again" : "Find printers"}
                        </Text>
                    </Pressable>

                    {devices.map((d) => {
                        const isSaved = saved?.id === d.id;
                        const isConnecting = connectingId === d.id;
                        return (
                            <Pressable
                                key={d.id}
                                onPress={() => handlePick(d)}
                                disabled={!!connectingId}
                                className={cn(
                                    "p-4 rounded-xl border flex-row items-center gap-3",
                                    isSaved ? "border-primary bg-primary/5" : "border-border bg-card",
                                )}
                            >
                                <Ionicons
                                    name={d.likelyPrinter ? "print-outline" : "bluetooth-outline"}
                                    size={20}
                                    color={d.likelyPrinter ? BRAND.brand : BRAND.dark}
                                />
                                <View className="flex-1">
                                    <Text className="text-foreground font-medium" numberOfLines={1}>
                                        {d.name}
                                    </Text>
                                    <Text className="text-muted-foreground text-xs">
                                        {d.likelyPrinter ? "Looks like a receipt printer" : "Other Bluetooth device"}
                                    </Text>
                                </View>
                                {isConnecting ? (
                                    <ActivityIndicator size="small" color={BRAND.brand} />
                                ) : isSaved ? (
                                    <Ionicons name="checkmark-circle" size={20} color={BRAND.brand} />
                                ) : (
                                    <Text className="text-primary text-sm font-semibold">Use</Text>
                                )}
                            </Pressable>
                        );
                    })}

                    {!scanning && devices.length === 0 && !saved && (
                        <Text className="text-muted-foreground text-sm leading-5">
                            Switch your printer on, then tap “Find printers”. Most 58mm / 80mm ESC/POS Bluetooth
                            printers work (Xprinter, Rongta, GoojPrt, Cashino and generic BT-58 models).
                        </Text>
                    )}

                    {error && (
                        <View className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 flex-row items-start gap-2">
                            <Ionicons name="alert-circle-outline" size={18} color={BRAND.red} />
                            <Text className="text-destructive text-sm flex-1 leading-5">{error}</Text>
                        </View>
                    )}
                </View>

                {/* Troubleshooting */}
                <View className="mx-5 mt-8 gap-3">
                    <Text className="text-muted-foreground text-xs uppercase tracking-wider font-medium">
                        Troubleshooting
                    </Text>
                    {[
                        {
                            q: "Printer not in the list?",
                            a: "Make sure it's on, charged, and not connected to another phone. Then search again.",
                        },
                        {
                            q: "It printed before but stopped?",
                            a: "Turn the printer off and on. EasyPOS reconnects automatically on the next print.",
                        },
                        {
                            q: "Blank or garbled print?",
                            a: "Your printer may not support ESC/POS. Check the paper is inserted thermal side out.",
                        },
                    ].map((item) => (
                        <View key={item.q} className="p-4 rounded-xl bg-card border border-border gap-1">
                            <Text className="text-foreground font-medium text-sm">{item.q}</Text>
                            <Text className="text-muted-foreground text-sm leading-5">{item.a}</Text>
                        </View>
                    ))}
                </View>
            </ScrollView>
        </View>
    );
}
