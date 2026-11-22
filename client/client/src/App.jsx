import {
  BrowserRouter,
  Routes,
  Route
} from "react-router-dom";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Home from "./pages/Home";
import CreateIdea from "./pages/CreateIdea";
import Ideas from "./pages/Ideas";
import IdeaDetails from "./pages/IdeaDetails";
import EditIdea from "./pages/EditIdea";

function App() {

  return (

    <BrowserRouter>

      <Routes>

        <Route
          path="/"
          element={<h1>HOME PAGE</h1>}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
          path="/home"
          element={<Home />}
        />

        <Route
          path="/create-idea"
          element={<CreateIdea />}
        />

        <Route
          path="/ideas"
          element={<Ideas />}
        />

        <Route
          path="/idea/:id"
          element={<IdeaDetails />}
        />

        <Route
          path="/edit-idea/:id"
          element={<EditIdea />}
        />

      </Routes>

    </BrowserRouter>

  );

}

export default App;