export default function AppLayout({ headerActions, children }) {
    return (
        <div className="app">
            <header className="app-header">
                <h1>Foo Bar</h1>
                {headerActions}
            </header>

            <main>{children()}</main>
        </div>
    );
}
