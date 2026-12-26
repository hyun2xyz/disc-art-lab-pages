-- Disc Art Lab • GPL-3.0-or-later
-- Open in Apple's Script Editor. Nothing is written until the last dialog
-- receives the printed product number and the explicit Record button.
-- This script only reads local drive information and the file you choose.
use AppleScript version "2.5"
use framework "Foundation"
use framework "DiscRecording"
use scripting additions

on inspectDrive(mediaCode)
    set deviceList to current application's DRDevice's devices()
    if (deviceList's |count|() as integer) is not 1 then error "기록에 사용할 외장 광학 드라이브 한 대만 맥에 연결하세요."
    set drive to deviceList's firstObject()
    if not (drive's isValid() as boolean) then error "연결을 확인하세요."
    if not (drive's mediaIsPresent() as boolean) then error "빈 디스크를 넣고 인식될 때까지 기다리세요."
    if (drive's mediaIsTransitioning() as boolean) or (drive's mediaIsBusy() as boolean) or (drive's mediaIsReserved() as boolean) then error "장치가 사용 중입니다. 다른 앱을 닫고 다시 확인하세요."
    if not (drive's mediaIsBlank() as boolean) then error "공디스크만 사용합니다. 기존 내용을 지우지 않습니다."
    set kind to (drive's mediaType()) as text
    set freeBlocks to (drive's mediaSpaceFree()'s sectors()) as integer
    if mediaCode is "43523" then
        if not (drive's writesDVD() as boolean) or kind is not (current application's DRDeviceMediaTypeDVDR as text) then error "빈 DVD-R 43523을 넣으세요."
        if freeBlocks < 2297888 then error "DVD-R 여유 섹터가 부족합니다."
    else if mediaCode is "43480" then
        if not (drive's writesCD() as boolean) or kind is not (current application's DRDeviceMediaTypeCDRW as text) then error "빈 CD-RW 43480을 넣으세요."
        if freeBlocks < 359847 then error "CD-RW 여유 섹터가 부족합니다."
    else
        error "지원하지 않는 디스크입니다."
    end if
    return {(drive's displayName() as text), (drive's ioRegistryEntryPath() as text), kind, freeBlocks}
end inspectDrive

on inspectImage(imagePath)
    set quotedImage to quoted form of imagePath
    set byteCount to do shell script "/usr/bin/stat -f %z " & quotedImage
    if imagePath ends with ".iso" and byteCount is "4706074624" then return "43523"
    if imagePath ends with ".wav" and byteCount is "846007388" then
        set signature to do shell script "/usr/bin/head -c 44 " & quotedImage & " | /usr/bin/base64"
        if signature is "UklGRlQMbTJXQVZFZm10IBAAAAABAAIARKwAABCxAgAEABAAZGF0YTAMbTI=" then return "43480"
    end if
    error "Disc Art Lab에서 완성한 43523용 ISO 또는 43480용 WAV 파일을 선택하세요. 파일 크기와 확장자를 확인하세요."
end inspectImage

on planFor(folderPath, codeText)
    if codeText is "43523" then
        set imageArgs to quoted form of (folderPath & "/disc.iso")
        set wanted to "2297888"
    else
        set imageArgs to "-audio " & quoted form of folderPath
        set wanted to "359847"
    end if
    set estimate to do shell script "/usr/bin/drutil size -nodrive " & imageArgs
    if estimate does not start with ("Blocks needed: " & wanted & " /") then error "macOS가 계산한 기록 용량을 확인하지 못했습니다." & return & estimate
    return imageArgs
end planFor

on releaseSnapshot(folderPath, imagePath)
    if folderPath is "" then return
    try
        if imagePath is not "" then do shell script "/bin/rm -f " & quoted form of imagePath
        do shell script "/bin/rmdir " & quoted form of folderPath
    end try
end releaseSnapshot

on run
    set workDir to ""
    set localPath to ""
    try
        set imageFile to choose file with prompt "Disc Art Lab에서 내려받은 ISO 또는 기록 전용 WAV를 선택하세요."
        set sourcePath to POSIX path of imageFile
        set codeText to my inspectImage(sourcePath)
        set priorState to my inspectDrive(codeText)
        set workDir to do shell script "/usr/bin/mktemp -d -t DiscArtLab"
        if codeText is "43523" then
            set localPath to workDir & "/disc.iso"
            set mediaText to "DVD-R · 한 번만 쓸 수 있습니다."
        else
            set localPath to workDir & "/track.wav"
            set mediaText to "CD-RW · 완성된 디스크를 오디오로 재생하지 마세요."
        end if
        do shell script "/bin/cp " & quoted form of sourcePath & " " & quoted form of localPath
        if (my inspectImage(localPath)) is not codeText then error "파일 형식이 달라졌습니다."
        do shell script "/usr/bin/cmp -s " & quoted form of sourcePath & " " & quoted form of localPath
        set imageArgs to my planFor(workDir, codeText)
        set promptText to (item 1 of priorState) & return & mediaText & return & sourcePath & return & return & "실제 기록을 위해 포장 품번 " & codeText & "을 입력하세요. 기록 중에는 케이블을 분리하지 마세요."
        set entry to display dialog promptText default answer "" buttons {"취소", "한 장 기록"} default button "취소" cancel button "취소" with title "Disc Art Lab · 실물 기록" with icon caution
        if button returned of entry is not "한 장 기록" then error number -128
        if text returned of entry is not codeText then error "품번이 일치하지 않아 기록을 취소했습니다."
        if (my inspectDrive(codeText)) is not equal to priorState then error "장치 상태가 바뀌어 기록을 중단했습니다."
        with timeout of 7200 seconds
            set reportText to do shell script "/usr/bin/caffeinate -i /usr/bin/drutil -drive 1 burn -noerase -noappendable -verify -eject " & imageArgs
        end timeout
        my releaseSnapshot(workDir, localPath)
        if (length of reportText) > 500 then set reportText to text -500 thru -1 of reportText
        display dialog "macOS 기록 명령이 종료됐습니다. 실물 결과를 확인하세요." & return & reportText buttons {"확인"} with title "Disc Art Lab"
    on error problemText number problemCode
        my releaseSnapshot(workDir, localPath)
        if problemCode is not -128 then display dialog problemText buttons {"닫기"} with title "Disc Art Lab · 중단" with icon caution
    end try
end run
