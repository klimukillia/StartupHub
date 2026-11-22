import { useState } from "react";
import axios from "axios";

function Login() {

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const handleLogin = async () => {

        try {

            const response = await axios.post(
                "http://localhost:5000/login",
                {
                    email,
                    password
                }
            );

            if (response.data === "Login success") {

    localStorage.setItem("userEmail", email);

    window.location.href = "/home";

} else {

    alert(response.data);

}

        } catch (error) {
            console.log(error);
        }

    };

    return (

        <div
            style={{
                background: "#0F172A",
                height: "100vh",
                display: "flex",
                justifyContent: "center",
                alignItems: "center"
            }}
        >

            <div
                style={{
                    background: "#1E293B",
                    padding: "40px",
                    borderRadius: "20px",
                    width: "350px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "15px"
                }}
            >

                <h1 style={{ color: "white" }}>
                    Login
                </h1>

                <input
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{
                        padding: "12px",
                        borderRadius: "10px",
                        border: "none"
                    }}
                />

                <input
                    type="password"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{
                        padding: "12px",
                        borderRadius: "10px",
                        border: "none"
                    }}
                />

                <button
                    onClick={handleLogin}
                    style={{
                        background: "#8B5CF6",
                        color: "white",
                        padding: "12px",
                        border: "none",
                        borderRadius: "10px",
                        cursor: "pointer",
                        fontSize: "16px"
                    }}
                >
                    Login
                </button>

            </div>

        </div>

    );

}

export default Login;