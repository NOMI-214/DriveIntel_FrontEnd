import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  StatusBar, FlatList, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Device } from 'react-native-ble-plx';
import { useTheme } from '../../context/ThemeContext';
import { darkColors } from '../../theme/colors';
import OBDService from '../../services/OBDService';
import { getUserId } from '../../services/api';
import { useOBD } from '../../context/OBDContext';

interface Props { navigation: any; }

const OBDConnectionScreen: React.FC<Props> = ({ navigation }) => {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [scanning, setScanning] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);

  const { isConnected, vin, setConnected, setVehicleId } = useOBD();

  useEffect(() => {
    return () => { OBDService.stopScan(); };
  }, []);

  const handleScan = async () => {
    setDevices([]);
    setScanning(true);

    await OBDService.scanForELM327(
      (device) => {
        setDevices(prev => {
          if (prev.find(d => d.id === device.id)) return prev;
          return [...prev, device];
        });
      },
      (error) => {
        setScanning(false);
        Alert.alert('Scan Error', error.toString());
      }
    );

    setTimeout(() => setScanning(false), 10000);
  };

  const handleConnect = async (device: Device) => {
    setSelectedDevice(device);
    setConnecting(true);
    OBDService.stopScan();

    const userId = getUserId();
    const success = await OBDService.connect(device, userId);

    if (success) {
      setConnected(true);
      setVehicleId(userId);
      OBDService.startPolling(2000);
      Alert.alert('Connected!', `Successfully connected to ${device.name}`, [
        { text: 'Go to Dashboard', onPress: () => navigation.goBack() },
      ]);
    } else {
      setSelectedDevice(null);
      Alert.alert('Connection Failed', 'Could not connect to ELM327 device. Make sure ignition is on and adapter is plugged in.');
    }
    setConnecting(false);
  };

  const handleDisconnect = async () => {
    Alert.alert('Disconnect', 'Disconnect from ELM327?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Disconnect', style: 'destructive', onPress: async () => {
          await OBDService.disconnect();
          setConnected(false);
          setVehicleId('');
          setSelectedDevice(null);
          setDevices([]);
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={colors.bgPrimary} />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backIcon}>‹</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>OBD-II Connection</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.container}>

        {/* Status Card */}
        <View style={[styles.statusCard, { borderColor: isConnected ? colors.healthy : colors.critical }]}>
          <View style={[styles.statusDot, { backgroundColor: isConnected ? colors.healthy : colors.critical }]} />
          <View style={styles.statusInfo}>
            <Text style={styles.statusTitle}>
              {isConnected ? 'ELM327 Connected' : 'ELM327 Disconnected'}
            </Text>
            {selectedDevice && (
              <Text style={styles.statusSub}>{selectedDevice.name || selectedDevice.id}</Text>
            )}
            {isConnected && vin ? (
              <Text style={styles.statusVin}>VIN: {vin}</Text>
            ) : isConnected ? (
              <Text style={styles.statusSub}>Reading VIN from ECU...</Text>
            ) : null}
            {isConnected && (
              <Text style={styles.statusSub}>Polling every 2s  •  Saving to cloud</Text>
            )}
          </View>
          {isConnected && (
            <TouchableOpacity style={styles.disconnectBtn} onPress={handleDisconnect}>
              <Text style={styles.disconnectBtnText}>Disconnect</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* How to Connect */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>📡 How to Connect</Text>
          <Text style={styles.infoStep}>1. Plug ELM327 adapter into OBD-II port (under dashboard)</Text>
          <Text style={styles.infoStep}>2. Turn on car ignition (engine on or ACC mode)</Text>
          <Text style={styles.infoStep}>3. Enable Bluetooth on your phone</Text>
          <Text style={styles.infoStep}>4. Tap Scan below to discover ELM327</Text>
          <Text style={styles.infoStep}>5. Tap on device name to connect</Text>
        </View>

        {/* Scan Button */}
        {!isConnected && (
          <TouchableOpacity
            style={styles.scanBtn}
            onPress={handleScan}
            disabled={scanning}
            activeOpacity={0.85}>
            {scanning
              ? <><ActivityIndicator color="#0A0E1A" size="small" /><Text style={styles.scanBtnText}>  Scanning...</Text></>
              : <Text style={styles.scanBtnText}>🔍  Scan for ELM327</Text>
            }
          </TouchableOpacity>
        )}

        {/* Device List */}
        {devices.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Found Devices ({devices.length})</Text>
            <FlatList
              data={devices}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.deviceCard}
                  onPress={() => handleConnect(item)}
                  disabled={connecting}>
                  <View style={styles.deviceLeft}>
                    <View style={styles.deviceIcon}>
                      <Text style={styles.deviceIconText}>📟</Text>
                    </View>
                    <View>
                      <Text style={styles.deviceName}>{item.name || 'Unknown Device'}</Text>
                      <Text style={styles.deviceId}>{item.id}</Text>
                      <Text style={styles.deviceRssi}>Signal: {item.rssi} dBm</Text>
                    </View>
                  </View>
                  {connecting && selectedDevice?.id === item.id
                    ? <ActivityIndicator color={colors.primary} />
                    : <Text style={styles.connectText}>Connect →</Text>
                  }
                </TouchableOpacity>
              )}
            />
          </>
        )}

        {/* Empty state */}
        {!scanning && devices.length === 0 && !isConnected && (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyIcon}>📡</Text>
            <Text style={styles.emptyText}>No ELM327 devices found</Text>
            <Text style={styles.emptySubText}>Make sure adapter is plugged in and Bluetooth is enabled</Text>
          </View>
        )}

        {/* Connected and back to dashboard */}
        {isConnected && (
          <TouchableOpacity style={styles.dashboardBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.dashboardBtnText}>← Back to Dashboard</Text>
          </TouchableOpacity>
        )}

      </View>
    </SafeAreaView>
  );
};

const createStyles = (colors: typeof darkColors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  backIcon: { fontSize: 32, color: colors.primary, lineHeight: 36 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  container: { flex: 1, padding: 16 },
  statusCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgCard, borderRadius: 14, padding: 16, marginBottom: 16, borderWidth: 1.5, gap: 12 },
  statusDot: { width: 12, height: 12, borderRadius: 6 },
  statusInfo: { flex: 1 },
  statusTitle: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  statusSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  statusVin: { fontSize: 12, color: colors.primary, marginTop: 3, fontWeight: '600', letterSpacing: 0.5 },
  disconnectBtn: { backgroundColor: '#FF525220', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderColor: colors.critical },
  disconnectBtnText: { fontSize: 12, color: colors.critical, fontWeight: '600' },
  infoCard: { backgroundColor: colors.bgCard, borderRadius: 14, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: colors.border },
  infoTitle: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 12 },
  infoStep: { fontSize: 13, color: colors.textSecondary, marginBottom: 6, lineHeight: 20 },
  scanBtn: { flexDirection: 'row', backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 15, alignItems: 'center', justifyContent: 'center', marginBottom: 20, shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 8 },
  scanBtnText: { color: '#0A0E1A', fontSize: 16, fontWeight: '800' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: 12 },
  deviceCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgCard, borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: colors.border, justifyContent: 'space-between' },
  deviceLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  deviceIcon: { width: 44, height: 44, borderRadius: 10, backgroundColor: '#00E5CC15', borderWidth: 1, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  deviceIconText: { fontSize: 20 },
  deviceName: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  deviceId: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  deviceRssi: { fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  connectText: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  emptyBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 40 },
  emptyIcon: { fontSize: 48 },
  emptyText: { fontSize: 16, fontWeight: '600', color: colors.textSecondary },
  emptySubText: { fontSize: 13, color: colors.textMuted, textAlign: 'center' },
  dashboardBtn: { marginTop: 16, backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  dashboardBtnText: { color: '#0A0E1A', fontSize: 15, fontWeight: '700' },
});

export default OBDConnectionScreen;
