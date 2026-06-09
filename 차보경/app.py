import http.server
import socketserver
import urllib.request
import urllib.parse
import json
import os
import sys

PORT = 8000

# Set the working directory to the directory of this script to correctly serve static files
os.chdir(os.path.dirname(os.path.abspath(__file__)))

class MealProxyHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        parsed_url = urllib.parse.urlparse(self.path)
        query_params = urllib.parse.parse_qs(parsed_url.query)
        
        # Endpoint routes
        if parsed_url.path == '/api/school':
            self.handle_school_api(query_params)
        elif parsed_url.path == '/api/meal':
            self.handle_meal_api(query_params)
        else:
            # If requesting root "/", serve index.html
            if parsed_url.path == '/':
                self.path = '/index.html'
            super().do_GET()
            
    def handle_school_api(self, params):
        school_name = params.get('name', [None])[0]
        if not school_name:
            self.send_error_response(400, "School name parameter 'name' is required.")
            return
            
        encoded_name = urllib.parse.quote(school_name)
        # NEIS Open API - School Info
        url = f"https://open.neis.go.kr/hub/schoolInfo?Type=json&pIndex=1&pSize=50&SCHUL_NM={encoded_name}"
        self.proxy_request(url)

    def handle_meal_api(self, params):
        atpt_code = params.get('atpt_code', [None])[0]
        schul_code = params.get('schul_code', [None])[0]
        date = params.get('date', [None])[0]  # format: YYYYMMDD
        
        if not atpt_code or not schul_code or not date:
            self.send_error_response(400, "Parameters 'atpt_code', 'schul_code', and 'date' (YYYYMMDD) are required.")
            return
            
        # NEIS Open API - Meal Service Diet Info
        url = f"https://open.neis.go.kr/hub/mealServiceDietInfo?Type=json&pIndex=1&pSize=10&ATPT_OFCDC_SC_CODE={atpt_code}&SD_SCHUL_CODE={schul_code}&MLSV_YMD={date}"
        self.proxy_request(url)
        
    def proxy_request(self, target_url):
        try:
            req = urllib.request.Request(target_url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=10) as response:
                response_data = response.read()
                
                # Forward successful response to client
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(response_data)
        except urllib.error.HTTPError as e:
            self.send_error_response(e.code, f"NEIS API HTTP error: {e.reason}")
        except urllib.error.URLError as e:
            self.send_error_response(502, f"Failed to connect to NEIS API: {e.reason}")
        except Exception as e:
            self.send_error_response(500, f"Internal Proxy Error: {str(e)}")
            
    def send_error_response(self, code, message):
        try:
            self.send_response(code)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            error_json = json.dumps({"error": message, "code": code})
            self.wfile.write(error_json.encode('utf-8'))
        except Exception as e:
            print(f"Error sending error response: {e}")

def run():
    # Allow port re-use to prevent address-already-in-use errors during rapid restarts
    socketserver.TCPServer.allow_reuse_address = True
    
    with socketserver.TCPServer(("", PORT), MealProxyHandler) as httpd:
        print("=============================================================")
        print(" [자운고등학교 급식 정보 조회 프로그램]")
        print(f" - 서버가 포트 {PORT}에서 성공적으로 시작되었습니다.")
        print(f" - 주소: http://localhost:{PORT}")
        print(" - 종료하려면 터미널에서 Ctrl + C를 누르세요.")
        print("=============================================================")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n서버가 사용자에 의해 종료되었습니다.")
            sys.exit(0)

if __name__ == "__main__":
    run()
