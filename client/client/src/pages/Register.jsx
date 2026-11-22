import { useState } from "react";
import axios from "axios";

function Register() {

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const handleRegister = async () => {

        try {

            const response = await axios.post(
                "http://localhost:5000/register",
                {
                    name,
                    email,
                    password
                }
            );

            alert(response.data);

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
                    Register
                </h1>

                <input
                    type="text"
                    placeholder="Name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    style={{
                        padding: "12px",
                        borderRadius: "10px",
                        border: "none"
                    }}
                />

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
                    onClick={handleRegister}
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
                    Register
                </button>

            </div>

        </div>

    );

}

export default Register;