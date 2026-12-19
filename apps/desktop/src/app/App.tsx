import { Routes, Route } from 'react-router-dom';
import { routes } from './routes';
import { Layout } from '../components/layout/Layout';

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {routes.map((route, index) => (
          <Route key={index} path={route.path} element={route.element} />
        ))}
      </Route>
    </Routes>
  );
}

export default App;
