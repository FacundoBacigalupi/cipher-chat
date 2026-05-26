@REM ----------------------------------------------------------------------------
@REM Licensed to the Apache Software Foundation (ASF) under one
@REM or more contributor license agreements.  See the NOTICE file
@REM distributed with this work for additional information
@REM regarding copyright ownership.  The ASF licenses this file
@REM to you under the Apache License, Version 2.0 (the
@REM "License"); you may not use this file except in compliance
@REM with the License.  You may obtain a copy of the License at
@REM
@REM    https://www.apache.org/licenses/LICENSE-2.0
@REM
@REM Unless required by applicable law or agreed to in writing,
@REM software distributed under the License is distributed on an
@REM "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
@REM KIND, either express or implied.  See the License for the
@REM specific language governing permissions and limitations
@REM under the License.
@REM ----------------------------------------------------------------------------

@REM ----------------------------------------------------------------------------
@REM Apache Maven Wrapper startup batch script, version 3.3.2
@REM ----------------------------------------------------------------------------

@IF "%__MVNW_ARG0_NAME__%"=="" (SET __MVNW_ARG0_NAME__=%~nx0)
@SET __MVNW_CMD__=
@SET __MVNW_ERROR__=
@SET __MVNW_BATCH_ECHO__=@REM
@IF "%MVNW_VERBOSE%"=="true" (
  @SET __MVNW_BATCH_ECHO__=echo
)
@%__MVNW_BATCH_ECHO__% __MVNW_START__

@REM detect if running on Windows Subsystem for Linux
@%__MVNW_BATCH_ECHO__% Maven Wrapper batch file processing...

@SET MAVEN_PROJECTBASEDIR=%MAVEN_BASEDIR%
@IF NOT "%MAVEN_PROJECTBASEDIR%"=="" goto endDetectBaseDir

@SET EXEC_DIR=%CD%
@SET WDIR=%EXEC_DIR%
:findBaseDir
@IF EXIST "%WDIR%"\.mvn goto baseDirFound
@cd ..
@IF "%WDIR%"=="%CD%" goto baseDirNotFound
@SET WDIR=%CD%
@goto findBaseDir

:baseDirFound
@SET MAVEN_PROJECTBASEDIR=%WDIR%
@cd "%EXEC_DIR%"
@goto endDetectBaseDir

:baseDirNotFound
@SET MAVEN_PROJECTBASEDIR=%EXEC_DIR%
@cd "%EXEC_DIR%"

:endDetectBaseDir
@%__MVNW_BATCH_ECHO__% Detected Maven project base dir: %MAVEN_PROJECTBASEDIR%

@SET WRAPPER_JAR="%MAVEN_PROJECTBASEDIR%\.mvn\wrapper\maven-wrapper.jar"
@SET WRAPPER_LAUNCHER=org.apache.maven.wrapper.MavenWrapperMain

@SET DOWNLOAD_URL="https://repo.maven.apache.org/maven2/org/apache/maven/wrapper/maven-wrapper/3.3.2/maven-wrapper-3.3.2.jar"

@FOR /F "usebackq tokens=1,2 delims==" %%A IN ("%MAVEN_PROJECTBASEDIR%\.mvn\wrapper\maven-wrapper.properties") DO (
    @IF "%%A"=="wrapperUrl" SET DOWNLOAD_URL=%%B
)

@IF EXIST %WRAPPER_JAR% (
    @%__MVNW_BATCH_ECHO__% Found %WRAPPER_JAR%
) ELSE (
    @%__MVNW_BATCH_ECHO__% Couldn't find %WRAPPER_JAR%, downloading it ...
    @%__MVNW_BATCH_ECHO__% Downloading from: %DOWNLOAD_URL%
    @powershell -Command "&{"^
		"$webclient = new-object System.Net.WebClient;"^
		"if (-not ([string]::IsNullOrEmpty('%MVNW_USERNAME%') -and [string]::IsNullOrEmpty('%MVNW_PASSWORD%'))) {"^
		"$webclient.Credentials = new-object System.Net.NetworkCredential('%MVNW_USERNAME%', '%MVNW_PASSWORD%');"^
		"}"^
		"[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; $webclient.DownloadFile('%DOWNLOAD_URL%', '%WRAPPER_JAR%')"^
		"}"
    @IF "%ERRORLEVEL%"=="0" @%__MVNW_BATCH_ECHO__% Finished downloading %WRAPPER_JAR%
    @IF NOT "%ERRORLEVEL%"=="0" goto error
)

@SET MAVEN_JAVA_EXE="%JAVA_HOME%/bin/java.exe"
@SET EXEC_ARGS="-classpath" "%WRAPPER_JAR%" "-Dmaven.multiModuleProjectDirectory=%MAVEN_PROJECTBASEDIR%" %WRAPPER_LAUNCHER% %MAVEN_CONFIG% %*
@IF "%MVNW_VERBOSE%"=="true" @echo -- Command: %MAVEN_JAVA_EXE% %EXEC_ARGS%
%MAVEN_JAVA_EXE% %EXEC_ARGS%
@IF "%ERRORLEVEL%"=="0" goto end
@SET ERROR_CODE=%ERRORLEVEL%

:error
@IF NOT "%__MVNW_BATCH_ECHO__%" == "@REM" (
  IF NOT "%MVNW_VERBOSE%"=="true" (
    ECHO.
    ECHO ERROR executing Maven wrapper
    ECHO.
  )
)
@goto mvn_error

:end
@%__MVNW_BATCH_ECHO__% __MVNW_END__
@cmd /C exit /B 0

:mvn_error
@%__MVNW_BATCH_ECHO__% __MVNW_END__
@cmd /C exit /B %ERROR_CODE%
