function Navbar() {

    return (

        <div
            style={{
                background: "#1E293B",
                padding: "20px",
                display: "flex",
                gap: "20px"
            }}
        >

            <a
                href="/home"
                style={{
                    color: "white",
                    textDecoration: "none"
                }}
            >
                Home
            </a>

            <a
                href="/ideas"
                style={{
                    color: "white",
                    textDecoration: "none"
                }}
            >
                Ideas
            </a>

            <a
                href="/create-idea"
                style={{
                    color: "white",
                    textDecoration: "none"
                }}
            >
                Create Idea
            </a>

        </div>

    );

}

export default Navbar;