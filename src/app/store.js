import { configureStore } from '@reduxjs/toolkit';
import pomodoroReducer from '../features/pomodoroSlice';
import routineReducer from '../features/routineSlice';
import taskReducer from '../features/taskSlice';
import themeReducer from '../features/themeSlice';

export const store = configureStore({
  reducer: {
    pomodoroReducer,
    routineReducer,
    taskReducer,
    themeReducer,
  },
});
