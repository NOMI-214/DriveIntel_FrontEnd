import React, { useEffect } from 'react';
import AppNavigator from './src/navigation/AppNavigator';
import AIService from './src/services/ai.service';

const App = () => {
  useEffect(() => {
    // Warm-up: load ONNX sessions and model params in the background
    // so the first Diagnostics scan has no cold-start delay.
    AIService.initialize().catch(err =>
      console.warn('[App] AI warm-up failed (will retry on first scan):', err)
    );
  }, []);

  return <AppNavigator />;
};

export default App;
